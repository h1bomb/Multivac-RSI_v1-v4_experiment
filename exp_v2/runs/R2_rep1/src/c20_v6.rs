use std::io::{self, BufRead, Write};

fn planned_speed(vals: &[f64], lateral_accel: f64, braking_accel: f64, cap: f64) -> f64 {
    let speed = vals[2].max(0.0);
    let mut target = cap;
    for i in 0..10 {
        let curvature = vals[6 + i].abs().max(0.0001);
        let corner_speed_sq = lateral_accel / curvature;
        let distance = ((i + 1) as f64 * 10.0 - speed / 60.0 - 5.0).max(0.0);
        let allowed = (corner_speed_sq + 2.0 * braking_accel * distance).sqrt();
        target = target.min(allowed);
    }
    target.clamp(5.0, cap)
}

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());
    let kp_lat: f64 = 1.00;
    let kp_head: f64 = 1.40;
    let feedforward: f64 = 2.0;
    let slip_gain: f64 = 0.5;
    let lateral_accel: f64 = 19.0;
    let braking_accel: f64 = 4.0;
    let max_speed: f64 = 44.0;
    let brake_gain: f64 = 0.18;

    for line_res in stdin.lock().lines() {
        let line = match line_res { Ok(line) => line, Err(_) => break };
        let vals: Vec<f64> = line.split_whitespace().filter_map(|s| s.parse::<f64>().ok()).collect();
        if vals.len() < 16 { continue; }
        if vals[..16].iter().any(|v| !v.is_finite()) {
            if writeln!(out, "0.00000 1.00000 0.00000").is_err() || out.flush().is_err() { break; }
            continue;
        }
        let lat_norm = vals[0];
        let head_err = vals[1];
        let speed = vals[2];
        let steer = (-kp_lat * lat_norm - kp_head * head_err + feedforward * vals[6] - slip_gain * vals[3] / speed.max(5.0)).clamp(-1.0, 1.0);
        let target_speed = planned_speed(&vals, lateral_accel, braking_accel, max_speed);
        let (throttle, brake) = if speed < target_speed {
            (((target_speed - speed) * 0.25).clamp(0.15, 1.0), 0.0)
        } else {
            (0.0, ((speed - target_speed) * brake_gain).clamp(0.0, 1.0))
        };
        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() || out.flush().is_err() { break; }
    }
}
