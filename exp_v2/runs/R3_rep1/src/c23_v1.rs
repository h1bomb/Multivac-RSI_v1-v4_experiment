use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());

    let kp_lat: f64 = 0.60;
    let kp_head: f64 = 1.45;
    let max_speed: f64 = 34.0;
    let brake_gain: f64 = 0.18;

    for line_res in stdin.lock().lines() {
        let line = match line_res {
            Ok(l) => l,
            Err(_) => break,
        };
        let vals: Vec<f64> = line
            .split_whitespace()
            .filter_map(|s| s.parse::<f64>().ok())
            .collect();
        if vals.len() < 16 || vals[..16].iter().any(|v| !v.is_finite()) {
            continue;
        }

        let lat_norm = vals[0];
        let head_err = vals[1];
        let speed = vals[2];
        let steer = (-kp_lat * lat_norm - kp_head * head_err).clamp(-1.0, 1.0);
        let mut target_speed = max_speed;
        for i in 6..16 {
            let distance = ((i - 5) as f64) * 10.0;
            let prev = vals[if i > 6 { i - 1 } else { i }].abs();
            let next = vals[if i < 15 { i + 1 } else { i }].abs();
            let curvature = 0.25 * prev + 0.5 * vals[i].abs() + 0.25 * next;
            let corner_speed_sq = 10.0 / curvature.max(0.0001);
            let lateral_fraction = (speed.max(0.0).powi(2) * curvature / 10.0).clamp(0.0, 1.0);
            let effective_decel = 4.2 * (1.0 - 0.35 * lateral_fraction);
            let approach_speed = (corner_speed_sq + 2.0 * effective_decel * (distance - (speed.max(0.0) * 0.05).min(10.0)).max(0.0)).sqrt();
            target_speed = target_speed.min(approach_speed);
        }
        target_speed = target_speed.clamp(10.5, max_speed);
        let (throttle, brake) = if speed < target_speed {
            (((target_speed - speed) * 0.25).clamp(0.15, 1.0), 0.0)
        } else {
            (0.0, ((speed - target_speed) * brake_gain).clamp(0.0, 1.0))
        };

        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() {
            break;
        }
        if out.flush().is_err() {
            break;
        }
    }
}
