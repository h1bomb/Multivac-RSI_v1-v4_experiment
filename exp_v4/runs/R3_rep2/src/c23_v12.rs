use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());
    let kp_lat: f64 = 0.45;
    let kp_head: f64 = 1.20;
    let max_speed: f64 = 42.0;
    let lateral_accel: f64 = 20.0;
    let braking_accel: f64 = 11.0;
    let steering_ff: f64 = 10.0;
    let slip_gain: f64 = 0.05;
    let speed_floor: f64 = 11.1;
    for line_res in stdin.lock().lines() {
        let line = match line_res { Ok(l) => l, Err(_) => break };
        let vals: Vec<f64> = line.split_whitespace().filter_map(|s| s.parse::<f64>().ok()).collect();
        if vals.len() < 16 || vals[..16].iter().any(|x| !x.is_finite()) { continue; }
        let lat_norm = vals[0];
        let head_err = vals[1];
        let speed = vals[2].max(0.0);
        let mut target_speed = max_speed;
        for i in 0..10 {
            let curvature = vals[6 + i].abs().max(0.0001);
            let corner_speed_sq = lateral_accel / curvature;
            let distance = 10.0 * (i as f64 + 1.0);
            let current_curvature = vals[6].abs();
            let lateral_fraction = (speed * speed * current_curvature / lateral_accel).clamp(0.0, 1.0);
            let available_braking = braking_accel * (1.0 - 0.5 * lateral_fraction * lateral_fraction).sqrt();
            let permitted_speed = (corner_speed_sq + 2.0 * available_braking * distance).sqrt();
            target_speed = target_speed.min(permitted_speed);
        }
        target_speed = target_speed.clamp(speed_floor, max_speed);
        let steer = (-kp_lat * lat_norm - kp_head * head_err - slip_gain * vals[3] + steering_ff * vals[6]).clamp(-1.0, 1.0);
        let (throttle, brake) = if speed < target_speed {
            (((target_speed - speed) * 0.25).clamp(0.15, 1.0), 0.0)
        } else {
            (0.0, ((speed - target_speed) * 0.18).clamp(0.0, 1.0))
        };
        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() { break; }
        let _ = out.flush();
    }
}
