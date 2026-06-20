const dotenv = require("dotenv");
const connectDB = require("./config/db");

dotenv.config();

connectDB();

const express = require("express");
const cors = require("cors");

const testRoute    = require("./routes/test");
const authRoute    = require("./routes/auth");
const predictRoute = require("./routes/predict"); // replaces routes/upload

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Exam Oracle Backend Running");
});

app.use("/api/test", testRoute);
app.use("/api/auth", authRoute);
app.use("/api/predict", predictRoute); // -> /api/predict/upload, /api/predict/ai, /api/predict/explain

app.get("/test-direct", (req, res) => {
  res.send("DIRECT ROUTE WORKS");
});

app.listen(5000, () => {
  console.log("Server running on port 5000");
});