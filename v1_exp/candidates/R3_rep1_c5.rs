use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());

    let weights: [f64; 6] = [1.0, 1.0, 0.9, 0.8, 0.7, 0.6];

    for line_res in stdin.lock().lines() {
        let line = match line_res {
            Ok(line) => line,
            Err(_) => break,
        };

        let vals: Vec<f64> = line
            .split_whitespace()
            .filter_map(|s| s.parse::<f64>().ok())
            .collect();
        if vals.len() < 16 {
            continue;
        }

        let lat_norm = vals[0];
        let head_err = vals[1];
        let speed = vals[2];

        // At lower speeds, progressively discount bends farther ahead.
        let lookahead_scale = ((speed - 10.0) / 24.0).clamp(0.0, 1.0);
        let mut max_curv = 0.0_f64;
        for i in 0..weights.len() {
            let distance_factor = 1.0 - (i as f64 / 5.0) * 0.5 * (1.0 - lookahead_scale);
            max_curv = max_curv.max(vals[6 + i].abs() * weights[i] * distance_factor);
        }

        let steer = (-0.45 * lat_norm - 1.20 * head_err).clamp(-1.0, 1.0);
        let target_speed = (34.0 / (1.0 + 490.0 * max_curv)).clamp(10.0, 34.0);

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
