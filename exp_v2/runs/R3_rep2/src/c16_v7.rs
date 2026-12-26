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
    let curvature_feedforward: f64 = 2.2;
    let lateral_velocity_gain: f64 = 0.12;
    let transition_gain: f64 = 0.0;
    let preview_weight: f64 = 0.0;

    for line_res in stdin.lock().lines() {
        let line = match line_res {
            Ok(line) => line,
            Err(_) => break,
        };
        let mut vals: Vec<f64> = line.split_whitespace()
            .filter_map(|s| s.parse::<f64>().ok()).collect();
        if vals.len() < 16 {
            continue;
        }
        if vals[..16].iter().any(|v| !v.is_finite()) {
            if writeln!(out, "0.00000 1.00000 0.00000").is_err() {
                break;
            }
            let _ = out.flush();
            continue;
        }
        for value in &mut vals[..16] {
            *value = value.clamp(-1.0e6, 1.0e6);
        }

        let lat_norm = vals[0];
        let head_err = vals[1];
        let speed = vals[2];
        let mut planned_speed = max_speed;
        for i in 6..16 {
            let transition = if i > 6 { (vals[i] - vals[i - 1]).abs() } else { 0.0 };
            let curvature = (vals[i].abs() + transition_gain * transition).max(1.0e-6);
            let corner_speed_sq = lateral_accel / curvature;
            let distance = ((i - 5) as f64 * 10.0 - 5.0).max(0.0);
            let allowed_speed = (corner_speed_sq + 2.0 * braking_accel * distance).sqrt();
            planned_speed = planned_speed.min(allowed_speed);
        }

        let preview_curvature = vals[6] * (1.0 - preview_weight) + vals[7] * preview_weight;
        let steer = (curvature_feedforward * preview_curvature - kp_lat * lat_norm - kp_head * head_err - lateral_velocity_gain * vals[3]).clamp(-1.0, 1.0);
        let target_speed = (planned_speed / (1.0 + 0.035 * vals[3].abs())).clamp(0.0, max_speed);
        let (throttle, brake) = if speed < target_speed {
            (((target_speed - speed) * 0.25).clamp(0.15, 1.0), 0.0)
        } else {
            (0.0, ((speed - target_speed) * brake_gain).clamp(0.0, 1.0))
        };
        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() {
            break;
        }
        let _ = out.flush();
    }
}
