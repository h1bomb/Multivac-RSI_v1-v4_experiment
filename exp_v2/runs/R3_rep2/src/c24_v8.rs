use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());
    let kp_lat: f64 = 0.45;
    let kp_head: f64 = 1.20;
    let max_speed: f64 = 34.0;
    let lateral_accel: f64 = 7.8;
    let braking_accel: f64 = 3.8;
    let brake_gain: f64 = 0.18;
    let curvature_feedforward: f64 = 3.2;
    let lateral_velocity_gain: f64 = 0.12;
    let transition_gain: f64 = 0.0;
    let preview_weight: f64 = 0.0;
    for line_res in stdin.lock().lines() {
        let line = match line_res { Ok(line) => line, Err(_) => break };
        let vals: Vec<f64> = line.split_whitespace().filter_map(|s| s.parse::<f64>().ok()).collect();
        if vals.len() != 16 || vals.iter().any(|v| !v.is_finite()) {
            if writeln!(out, "0.00000 1.00000 0.00000").is_err() { break; }
            let _ = out.flush();
            continue;
        }
        let vals: Vec<f64> = vals.into_iter().map(|v| v.clamp(-1.0e6, 1.0e6)).collect();
        let lat_norm = vals[0];
        let head_err = vals[1];
        let speed = vals[2];
        let mut planned_speed = max_speed;
        for i in (6..16).rev() {
            let local_limit = (lateral_accel / vals[i].abs().max(1.0e-6)).sqrt().min(max_speed);
            planned_speed = local_limit.min((planned_speed * planned_speed + 20.0 * braking_accel).sqrt());
        }
        planned_speed = (planned_speed * planned_speed + 10.0 * braking_accel).sqrt().min(max_speed);
        let p = ((speed.max(0.0) * 0.55 - 10.0) / 10.0).clamp(0.0, 1.0);
        let preview_curvature = vals[6] * (1.0 - p) + vals[7] * p;
        let steer = (curvature_feedforward * preview_curvature - kp_lat * lat_norm - kp_head * head_err - lateral_velocity_gain * vals[3]).clamp(-1.0, 1.0);
        let target_speed = planned_speed.clamp(0.0, max_speed);
        let (throttle, brake) = if speed < target_speed {
            (((target_speed - speed) * 0.25).clamp(0.15, 1.0), 0.0)
        } else {
            (0.0, ((speed - target_speed) * brake_gain).clamp(0.0, 1.0))
        };
        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() { break; }
        let _ = out.flush();
    }
}
