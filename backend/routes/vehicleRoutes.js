import express from "express";
import fs from "fs";
import path from "path";

const router = express.Router();

router.get("/route", (req, res) => {
    const filePath = path.join(process.cwd(), "data", "dummy-route.json");
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    res.json(data);
});

router.get("/summary", (req, res) => {
    const filePath = path.join(process.cwd(), "data", "dummy-route.json");
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    const totalPoints = data.length;
    const totalDistance = (totalPoints * 0.3).toFixed(2);
    const avgSpeed = (
        data.reduce((sum, point) => sum + point.speed, 0) / totalPoints
    ).toFixed(2);
    res.json({
        totalPoints,
        totalDistance,
        avgSpeed,
    });
});

export default router;
