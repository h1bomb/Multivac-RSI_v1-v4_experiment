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
        let mut max_curv = 0.0_f64;
        for &c in &vals[6..12] {
            max_curv = max_curv.max(c.abs());
        }

        let steer = (-0.45 * lat_norm - 1.20 * head_err + 2.5 * vals[6])
            .clamp(-1.0, 1.0);
        let target_speed = (5.4 / max_curv.max(0.001)).sqrt().clamp(12.0, 28.0);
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
