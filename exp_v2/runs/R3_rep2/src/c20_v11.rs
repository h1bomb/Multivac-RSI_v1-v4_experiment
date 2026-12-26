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
    for line_res in stdin.lock().lines() {
        let line = match line_res { Ok(line) => line, Err(_) => break };
        let mut vals: Vec<f64> = line.split_whitespace().filter_map(|s| s.parse::<f64>().ok()).collect();
        if vals.len() < 16 { continue; }
        if vals[..16].iter().any(|v| !v.is_finite()) {
            if writeln!(out, "0.00000 1.00000 0.00000").is_err() { break; }
            let _ = out.flush();
            continue;
        }
        for value in &mut vals[..16] { *value = value.clamp(-1.0e6, 1.0e6); }
        let lat_norm = vals[0];
        let head_err = vals[1];
        let speed = vals[2];
        let mut envelope = [max_speed; 10];
        for j in 0..10 { let k = vals[6 + j].abs(); let change = if j > 0 { (vals[6 + j] - vals[5 + j]).abs() } else { 0.0 }; envelope[j] = (lateral_accel / (k + 0.35 * change).max(1.0e-6)).sqrt().min(max_speed); }
        for j in (0..9).rev() { envelope[j] = envelope[j].min((envelope[j + 1] * envelope[j + 1] + 20.0 * braking_accel).sqrt()); }
        let planned_speed = (envelope[0] * envelope[0] + 10.0 * braking_accel).sqrt().min(max_speed);
        let preview_distance = (planned_speed.min(speed.max(0.0)) * 0.75).clamp(10.0, 40.0);
        let preview_index = (preview_distance / 10.0 - 1.0).clamp(0.0, 3.0);
        let j = (preview_index.floor() as usize).min(2);
        let w = (preview_index - j as f64).clamp(0.0, 1.0);
        let preview_curvature = vals[6 + j] * (1.0 - w) + vals[7 + j] * w;
        let transition = (vals[8] - vals[6]).clamp(-0.15, 0.15);
        let steer = (curvature_feedforward * preview_curvature + 1.2 * transition - kp_lat * lat_norm - kp_head * head_err - lateral_velocity_gain * vals[3]).clamp(-1.0, 1.0);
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
