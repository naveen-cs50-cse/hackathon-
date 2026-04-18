/* ═══════════════════════════════════════
   EXPOSUREGUARD — FINAL STABLE VERSION
   ═══════════════════════════════════════ */

// ─── STATE ───
let currentResults = {};
let scanHistory = [];
let partialRisk = 0;

// ─── ENTER KEY ───
document.getElementById('domainInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleScan();
});

// ─── SCAN ───
function handleScan() {
  const domain = document.getElementById('domainInput').value.trim();

  if (!domain) {
    showError("Enter domain");
    return;
  }

  hideError();
  showLoading(domain);
  hideHero();
  hideResults();

  currentResults = {};
  partialRisk = 0;

  document.getElementById('liveFeed').innerHTML = '';

  // 🔥 Reset Risk UI
  document.getElementById('scoreNumber').innerHTML =
    `<span id="riskLoader">Analyzing...</span>`;
  document.getElementById('riskBadge').textContent = 'Analyzing...';
  document.getElementById('gaugeBar').style.width = '0%';
  const ringFill = document.getElementById('ringFill');
  if (ringFill) {
    ringFill.style.strokeDashoffset = '314';
  }

  // 🔥 Show results after 1 sec
  setTimeout(() => {
    hideLoading();
    showResults();
  }, 1000);

  const eventSource = new EventSource(`http://localhost:5000/api/scan?domain=${domain}`);

  eventSource.onmessage = (event) => {
    const { key, data } = JSON.parse(event.data);
    currentResults[key] = data;
    updateUI(key, data);
  };

  eventSource.addEventListener('end', () => {
    eventSource.close();
    saveToHistory(domain);
  });

  eventSource.onerror = () => {
    showError("Backend error");
    hideLoading();
    eventSource.close();
  };
}

// ─── MAIN UPDATE ───
function updateUI(key, data) {

  // ❌ don't show useless cards
  if (!['risk', 'ai'].includes(key)) {
    renderLiveCard(key, data);
  }

  // 🔥 progressive risk
  updatePartialRisk(key, data);

  // 🔥 final risk
  if (key === 'risk') renderFinalRisk(data);

  // ─── FIXED UI BINDINGS ───
if (key === 'subdomains') {

  const subs = Array.isArray(data)
    ? data
    : data.subdomains || [];

  document.getElementById('statSubdomainsVal').textContent = subs.length;
}


  if (key === 'ip_found') {
    document.getElementById('infoIp').textContent = data;
  }

  if (key === 'ipinfo') {
    document.getElementById('infoLocation').textContent =
      `${data.city || ''}, ${data.country || ''}`;

    document.getElementById('infoIsp').textContent =
      data.isp || data.org || 'Unknown';
  }

  if (key === 'abuse') {
    const score = data.abuseScore || 0;

    document.getElementById('statAbuseVal').textContent = score + '%';

    const status = document.getElementById('infoStatus');
    status.textContent = score > 10 ? '⚠️ FLAGGED' : '✅ CLEAR';
    status.className = score > 10 ? 'info-val red' : 'info-val green';
  }

  if (key === 'shodan' || key === 'censys') {
    if (data.ports) renderPorts(data.ports);
  }

  if (key === 'ai') {
    document.getElementById('aiText').innerHTML =
      `<b>VERDICT:</b> ${data.attackSummary || 'No analysis available'}`;

    // Populate recommendations
    const suggestGrid = document.querySelector('.suggest-grid');
    if (data.fixes && data.fixes.length > 0) {
      suggestGrid.innerHTML = data.fixes.map(fix => `
        <div class="sug-card">
          <div class="sug-icon">🔧</div>
          <div>
            <div class="sug-title">${fix}</div>
            <div class="sug-desc">Recommended action to improve security.</div>
          </div>
        </div>
      `).join('');
    }
  }

  updateRiskBreakdown();
}

// ─── LIVE CARD ───
function renderLiveCard(type, data) {

  const feed = document.getElementById('liveFeed');

  const titleMap = {
    ip_found: "IP FOUND",
    dns: "DNS",
    headers: "HEADERS",
    hibp: "HIBP",
    github: "GITHUB",
    ssl: "SSL",
    abuse: "ABUSE",
    shodan: "SHODAN",
    ipinfo: "IP INFO",
    subdomains: "SUBDOMAINS"
  };

  const explanationMap = {
    ip_found: "Resolved server IP of target",
    dns: "Email security configuration",
    headers: "Security headers status",
    hibp: "Data breach exposure check",
    github: "Public repo leak scan",
    ssl: "HTTPS security strength",
    abuse: "IP reputation score",
    shodan: "Open ports exposed",
    ipinfo: "Server location & ISP",
    subdomains: "Discovered subdomains"
  };

  const card = document.createElement('div');
  card.className = 'card';

  card.innerHTML = `
    <div class="card-eyebrow">${titleMap[type] || type}</div>
    <div class="card-desc">${explanationMap[type] || ''}</div>
    <div class="pretty-content">${formatData(type, data)}</div>
  `;

  feed.appendChild(card);
}

// ─── FORMAT DATA ───
function formatData(type, data) {

  if (!data) return "No data";

  switch (type) {

    case 'ip_found':
      return `<b>${data}</b>`;

    case 'dns':
      return `
        SPF: ${data.hasSPF ? '✅ Present' : '❌ Missing'}<br>
        DMARC: ${data.hasDMARC ? '✅ Present' : '❌ Missing'}
      `;

    case 'headers':
      return data.missing?.length
        ? data.missing.map(h => `❌ ${h}`).join('<br>')
        : '✅ All headers present';

    case 'hibp':
      return data.breaches > 0
        ? `⚠️ ${data.breaches} breaches`
        : '✅ No breaches';

    case 'github':
      return data.totalFindings > 0
        ? `⚠️ ${data.totalFindings} leaks`
        : '✅ No leaks';

    case 'ssl':
      return `Grade: ${data.grade}`;

    case 'abuse':
      return `Score: ${data.abuseScore || 0}%`;

    case 'shodan':
    case 'censys':
      return data.ports?.length
        ? data.ports.map(p => `🔓 Port ${p}`).join('<br>')
        : 'No open ports';

    case 'ipinfo':
      return `${data.city}, ${data.country}<br>${data.isp}`;

    case 'subdomains': {

  const subs = Array.isArray(data)
    ? data
    : data.subdomains || [];

  if (!subs.length) return '❌ No subdomains found';

  const visible = subs.slice(0, 10);
  const remaining = subs.length - 10;

  return `
    <div class="sub-box">
      ${visible.map(s => {

        const risky = s.includes('admin') || s.includes('dev') || s.includes('test');

        return `
          <div class="sub-item ${risky ? 'risky' : ''}">
            <span class="sub-icon">${risky ? '⚠' : '🌐'}</span>
            <span class="sub-name">${s}</span>
          </div>
        `;
      }).join('')}

      ${remaining > 0 ? `
        <div class="sub-more">
          +${remaining} more...
        </div>
      ` : ''}

    </div>
  `;
}
    default:
      return "";
  }
}

// ─── PARTIAL RISK ───
function updatePartialRisk(key, data) {

  switch (key) {

    case 'headers':
      if (data.missing?.length) partialRisk += 15;
      break;

    case 'dns':
      if (!data.hasSPF) partialRisk += 10;
      if (!data.hasDMARC) partialRisk += 10;
      break;

    case 'ssl':
      if (data.grade !== 'A') partialRisk += 10;
      break;

    case 'shodan':
    case 'censys':
      if (data.ports?.length > 2) partialRisk += 15;
      break;

    case 'abuse':
      partialRisk += Math.min(data.abuseScore || 0, 20);
      break;

    case 'hibp':
      if (data.breaches > 0) partialRisk += 20;
      break;

    case 'github':
      if (data.totalFindings > 0) partialRisk += 15;
      break;
  }

  if (partialRisk > 80) partialRisk = 80;

  renderPartialRisk(partialRisk);
}

function updateRiskBreakdown() {

  let headers = 0;
  let dns = 0;
  let ports = 0;
  let abuse = 0;
  let ssl = 0;

  // HEADERS → max 40
  if (currentResults.headers?.missing?.length) {
    headers = Math.min(currentResults.headers.missing.length * 10, 40);
  }

  // DNS → max 20
  if (currentResults.dns) {
    if (!currentResults.dns.hasSPF) dns += 10;
    if (!currentResults.dns.hasDMARC) dns += 10;
  }

  // PORTS → max 20
  if (currentResults.shodan?.ports?.length) {
    ports = Math.min(currentResults.shodan.ports.length * 5, 20);
  }

  // ABUSE → max 20
  if (currentResults.abuse?.abuseScore) {
    abuse = Math.min(currentResults.abuse.abuseScore, 20);
  }

  // SSL → max 10
  if (currentResults.ssl && currentResults.ssl.grade !== 'A') {
    ssl = 10;
  }

  // 🔥 SET VALUES (numbers beside labels)
  document.getElementById('valHeaders').textContent = `+${headers}`;
  document.getElementById('valDNS').textContent = `+${dns}`;
  document.getElementById('valPorts').textContent = `+${ports}`;
  document.getElementById('valAbuse').textContent = `+${abuse}`;
  document.getElementById('valSSL').textContent = `+${ssl}`;

  // 🔥 SET BAR WIDTHS
  document.getElementById('bdHeaders').style.width = headers + '%';
  document.getElementById('bdDNS').style.width = dns + '%';
  document.getElementById('bdPorts').style.width = ports + '%';
  document.getElementById('bdAbuse').style.width = abuse + '%';
  document.getElementById('bdSSL').style.width = ssl + '%';
}


// ─── PARTIAL RENDER ───
function renderPartialRisk(score) {

  document.getElementById('scoreNumber').textContent = score;
  document.getElementById('gaugeBar').style.width = score + '%';

  const ringFill = document.getElementById('ringFill');
  if (ringFill) {
    const circumference = 314;
    const dashoffset = circumference - (circumference * score / 100);
    ringFill.style.strokeDashoffset = dashoffset;
  }

  const badge = document.getElementById('riskBadge');
  badge.textContent = `Analyzing... (${score})`;
  badge.className = 'risk-badge medium';
}

// ─── FINAL RISK ───
function renderFinalRisk(riskData) {

  const score = riskData.score || 0;

  setTimeout(() => {

    document.getElementById('scoreNumber').textContent = score;
    document.getElementById('gaugeBar').style.width = score + '%';

    const ringFill = document.getElementById('ringFill');
    if (ringFill) {
      const circumference = 314;
      const dashoffset = circumference - (circumference * score / 100);
      ringFill.style.strokeDashoffset = dashoffset;
    }

    const badge = document.getElementById('riskBadge');
    const level = (riskData.level || 'low').toLowerCase();

    badge.className = `risk-badge ${level}`;
    badge.textContent =
      level === 'high' ? '🚨 HIGH RISK' :
      level === 'medium' ? '⚠️ MEDIUM RISK' :
      '✅ LOW RISK';

  }, 500);
}

// ─── PORTS ───
function renderPorts(ports) {
  document.getElementById('statPortsVal').textContent = ports.length;
}

function appendChatMessage(sender, text) {
  const chatMessages = document.getElementById('chatMessages');
  const messageEl = document.createElement('div');
  messageEl.className = `chat-message ${sender}`;
  messageEl.innerHTML = `
    <div class="chat-bubble">
      <strong>${sender === 'user' ? 'You:' : 'Assistant:'}</strong> ${text}
    </div>
  `;
  chatMessages.appendChild(messageEl);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}


async function generateChatReply(question) {
  try {
    const response = await fetch('http://localhost:5000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: question,
        scanResults: currentResults
      })
    });

    const data = await response.json();
    return data.reply || "Unable to get response from AI.";

  } catch (err) {
    console.error('Chat Error:', err);
    return "Network error. Please check the backend.";
  }
}

async function handleChatSend() {
  const input = document.getElementById('chatInput');
  const question = input.value.trim();
  if (!question) return;

  appendChatMessage('user', question);
  input.value = '';
  input.focus();

  const reply = await generateChatReply(question);
  appendChatMessage('assistant', reply);
}

// ─── HISTORY ───
function saveToHistory(domain) {
  const score = currentResults.risk?.score || 0;
  const risk = currentResults.risk?.level || 'Low';

  scanHistory.unshift({ domain, score, risk });
  renderHistory();
}

function renderHistory() {
  const historyList = document.getElementById('historyList');
  
  if (scanHistory.length === 0) {
    historyList.innerHTML = '<div class="history-empty">No data processed yet.</div>';
    return;
  }

  historyList.innerHTML = scanHistory.map(item => `
    <div class="history-row">
      <span class="history-domain">${item.domain}</span>
      <span class="history-score ${item.risk.toLowerCase()}">
        ${item.score}/100 • ${item.risk}
      </span>
    </div>
  `).join('');
}

// ─── HELPERS ───
function showError(msg) {
  const el = document.getElementById('errorBanner');
  el.textContent = msg;
  el.style.display = 'block';
}

function hideError() {
  document.getElementById('errorBanner').style.display = 'none';
}

function showLoading(domain) {
  document.getElementById('loadingDomain').textContent = domain;
  document.getElementById('loadingState').style.display = 'flex';
}

function hideLoading() {
  document.getElementById('loadingState').style.display = 'none';
}

function showResults() {
  document.getElementById('results').style.display = 'flex';
}

function hideResults() {
  document.getElementById('results').style.display = 'none';
}

function hideHero() {
  document.getElementById('heroSection').style.display = 'none';
}



let currentTheme = localStorage.getItem('theme') || 'dark';

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.getElementById('themeIcon').textContent =
    theme === 'dark' ? '☀️' : '🌙';
}

function toggleTheme() {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', currentTheme);
  applyTheme(currentTheme);
}

// 🔥 Apply on load
document.addEventListener('DOMContentLoaded', () => {
  applyTheme(currentTheme);

  const chatInput = document.getElementById('chatInput');
  if (chatInput) {
    chatInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        handleChatSend();
      }
    });
  }
});