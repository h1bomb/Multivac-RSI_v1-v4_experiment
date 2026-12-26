use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());
    let plan_mode: u8 = 2; // paired ablation
    let steer_mode: u8 = 0;
    let max_speed: f64 = 34.0;
    let lateral_accel: f64 = 7.8;
    let braking_accel: f64 = 3.8;
    for line_res in stdin.lock().lines() {
        let line = match line_res { Ok(line) => line, Err(_) => break };
        let vals: Vec<f64> = line.split_whitespace().filter_map(|s| s.parse::<f64>().ok()).collect();
        if vals.len() != 16 || vals.iter().any(|v| !v.is_finite()) {
            if writeln!(out, "0.00000 1.00000 0.00000").is_err() { break; }
            let _ = out.flush();
            continue;
        }
        let v: Vec<f64> = vals.iter().map(|x| x.clamp(-1.0e6, 1.0e6)).collect();
        let speed = v[2];
        let mut planned_speed = max_speed;
        if plan_mode == 1 {
            let mut envelope = max_speed * max_speed;
            for i in (6..16).rev() {
                let curve_limit = lateral_accel / v[i].abs().max(1.0e-6);
                envelope = (envelope + 2.0 * braking_accel * 10.0).min(curve_limit);
            }
            planned_speed = (envelope + 2.0 * braking_accel * 5.0).sqrt().min(max_speed);
        } else {
            for i in 6..16 {
                let mut curvature = v[i].abs();
                if plan_mode == 2 && i > 6 && v[i] * v[i - 1] < 0.0 {
                    curvature += 0.45 * (v[i] - v[i - 1]).abs();
                }
                let corner_speed_sq = lateral_accel / curvature.max(1.0e-6);
                let distance = ((i - 5) as f64 * 10.0 - 5.0).max(0.0);
                let allowed_speed = (corner_speed_sq + 2.0 * braking_accel * distance).sqrt();
                planned_speed = planned_speed.min(allowed_speed);
            }
            if plan_mode == 3 {
                let risk = (v[0].abs() * 0.8 + v[3].abs() * 0.12).clamp(0.0, 0.35);
                planned_speed *= 1.0 - risk;
            }
        }
        let mut preview_curvature = v[6];
        if steer_mode == 1 {
            let weight = ((speed - 12.0) / 40.0).clamp(0.0, 0.45);
            preview_curvature = v[6] * (1.0 - weight) + v[7] * weight;
        } else if steer_mode == 2 {
            let change = (v[7] - v[6]).clamp(-0.08, 0.08);
            preview_curvature += 0.35 * change;
        }
        let mut correction = -0.45 * v[0] - 1.20 * v[1] - 0.12 * v[3];
        if steer_mode == 3 {
            let left = v[4].max(0.0);
            let right = v[5].max(0.0);
            let edge_bias = (1.0 / (right + 1.0) - 1.0 / (left + 1.0)).clamp(-0.5, 0.5);
            correction += 0.35 * edge_bias;
        }
        let steer = (3.2 * preview_curvature + correction).clamp(-1.0, 1.0);
        let target_speed = planned_speed.clamp(0.0, max_speed);
        let (throttle, brake) = if speed < target_speed {
            (((target_speed - speed) * 0.25).clamp(0.15, 1.0), 0.0)
        } else {
            (0.0, ((speed - target_speed) * 0.18).clamp(0.0, 1.0))
        };
        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() { break; }
        let _ = out.flush();
    }
}
