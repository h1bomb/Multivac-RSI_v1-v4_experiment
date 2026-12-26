use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());

    let kp_lat: f64 = 0.45;
    let kp_head: f64 = 1.20;
    let curv_slowdown: f64 = 450.0;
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
        let track_width = vals[4] + vals[5];

        let mut max_curv = 0.0_f64;
        for i in 6..12 {
            let c = vals[i].abs();
            if c > max_curv {
                max_curv = c;
            }
        }

        let steer = (-kp_lat * lat_norm - kp_head * head_err).clamp(-1.0, 1.0);
        let max_speed: f64 = if track_width > 17.5 { 36.0 } else { 34.0 };
        let min_speed = if track_width > 17.5 { 36.0 } else if track_width > 16.5 { 19.25 } else { 10.0 };
        let target_speed = (max_speed / (1.0 + curv_slowdown * max_curv)).clamp(min_speed, max_speed);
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
