import express from "express";
import cors from "cors";
import "dotenv/config";

import appointmentRoutes from "./routes/appointment.routes.js";

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/appointment", appointmentRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
