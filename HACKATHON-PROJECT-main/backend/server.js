process.on('unhandledRejection', (reason, promise) => {
  console.error('🚨 Unhandled Rejection at:', promise, 'reason:', reason);
});


import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import routes from "./routes/routes.js";


dotenv.config();

const app = express();

app.use(cors({
  origin: "*"
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", routes);

app.get("/", (req, res) => {
  res.json("hello buddy");
});

app.listen(5000, () => {
  console.log("Server running on port 5000");
});