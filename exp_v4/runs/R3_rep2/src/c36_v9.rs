use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());
    let kp_lat: f64 = 0.45;
    let kp_head: f64 = 1.20;
    let max_speed: f64 = 42.0;
    let lateral_accel: f64 = 18.0;
    let braking_accel: f64 = 14.0;
    let steering_ff: f64 = 12.0;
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
            let local_curve = vals[6].abs();
            let transition = ((curvature - local_curve).max(0.0) / curvature).clamp(0.0, 1.0);
            let utilization = (local_curve / curvature).clamp(0.0, 1.0);
            let effective_brake = (braking_accel + 4.0 * transition) * (1.0 - 0.10 * utilization * utilization).sqrt();
            let permitted_speed = (corner_speed_sq + 2.0 * effective_brake * distance).sqrt();
            target_speed = target_speed.min(permitted_speed);
        }
        target_speed = target_speed.clamp(speed_floor, max_speed);
        let half_width = ((vals[4] + vals[5]) * 0.5).max(1.0);
        let preview = 0.25 * vals[6] + 0.5 * vals[7] + 0.25 * vals[8];
        let offset = (preview * 50.0).clamp(-0.8, 0.8) / half_width;
        let steer = (-kp_lat * (lat_norm - offset) - kp_head * head_err - slip_gain * vals[3] + steering_ff * vals[6]).clamp(-1.0, 1.0);
        let (throttle, brake) = if speed < target_speed {
            (((target_speed - speed) * 0.25).clamp(0.15, 1.0), 0.0)
        } else {
            (0.0, ((speed - target_speed) * 0.09).clamp(0.0, 1.0))
        };
        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() { break; }
        let _ = out.flush();
    }
}