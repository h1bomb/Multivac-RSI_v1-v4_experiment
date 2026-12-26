use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());

    for line_res in stdin.lock().lines() {
        let line = match line_res {
            Ok(line) => line,
            Err(_) => break,
        };
        let vals: Vec<f64> = line.split_whitespace()
            .filter_map(|s| s.parse::<f64>().ok())
            .collect();
        if vals.len() < 16 {
            continue;
        }
        if vals[..16].iter().any(|v| !v.is_finite()) {
            if writeln!(out, "0.0 1.0 0.0").is_err() { break; }
            let _ = out.flush();
            continue;
        }

        let lat_norm = vals[0];
        let head_err = vals[1];
        let speed = vals[2];
        let steer = (-0.45 * lat_norm - 1.20 * head_err).clamp(-1.0, 1.0);

        let lateral_accel: f64 = 3.0;
        let preview_decel: f64 = 1.0;
        let mut target_speed: f64 = 22.0;
        for i in 0..10 {
            let curvature = vals[6 + i].abs().max(0.0001);
            let corner_speed_sq = lateral_accel / curvature;
            let distance = ((i + 1) as f64 * 10.0 - 8.0).max(0.0);
            let approach_speed = (corner_speed_sq + 2.0 * preview_decel * distance).sqrt();
            target_speed = target_speed.min(approach_speed);
        }
        let lateral_fraction = ((lat_norm.abs() - 0.35) / 0.35).clamp(0.0, 1.0);
        target_speed = (target_speed - 2.0 * lateral_fraction).clamp(8.0, 22.0);

        let (throttle, brake) = if speed < target_speed {
            (((target_speed - speed) * 0.25).clamp(0.15, 1.0), 0.0)
        } else {
            (0.0, ((speed - target_speed) * 0.18).clamp(0.0, 1.0))
        };
        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() { break; }
        let _ = out.flush();
    }
}
