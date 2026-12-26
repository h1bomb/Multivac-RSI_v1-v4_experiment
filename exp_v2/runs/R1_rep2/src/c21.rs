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
        if vals.len() < 16 || vals[..16].iter().any(|v| !v.is_finite()) {
            continue;
        }

        let lat_norm = vals[0];
        let head_err = vals[1];
        let speed = vals[2];
        let steer = (-0.60 * lat_norm - 1.35 * head_err + 2.5 * vals[6])
            .clamp(-1.0, 1.0);

        let mut target_speed = 28.0_f64;
        for i in 0..10 {
            let curvature = vals[6 + i].abs().max(0.001);
            let gentle_fraction = ((0.04 - curvature) / 0.02).clamp(0.0, 1.0);
            let lateral_accel = 6.0 + 11.0 * gentle_fraction;
            let corner_speed = (lateral_accel / curvature).sqrt().clamp(12.0, 28.0);
            let distance = (i as f64 * 10.0 - 5.0).max(0.0);
            let approach_speed = (corner_speed * corner_speed + 2.0 * 2.5 * distance).sqrt();
            target_speed = target_speed.min(approach_speed);
        }

        let (throttle, brake) = if speed < target_speed {
            (((target_speed - speed) * 0.25).clamp(0.15, 1.0), 0.0)
        } else {
            (0.0, ((speed - target_speed) * 0.18).clamp(0.0, 1.0))
        };

        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() {
            break;
        }
        if out.flush().is_err() {
            break;
        }
    }
}
