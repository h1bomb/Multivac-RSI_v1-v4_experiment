use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());

    let kp_lat: f64 = 0.30;
    let kp_head: f64 = 1.20;
    let max_speed: f64 = 34.0;
    let curv_slowdown: f64 = 520.0;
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
        let mut max_curv = 0.0_f64;
        for i in 6..12 {
            max_curv = max_curv.max(vals[i].abs());
        }

        let steer = (-kp_lat * lat_norm - kp_head * head_err + (7.0 + 3.0 * ((speed - 10.0) / 10.0).clamp(0.0, 1.0)) * vals[6]).clamp(-1.0, 1.0);
        let min_target_speed = if vals[4] + vals[5] >= 16.8 { 16.0 } else { 10.0 };
        let target_speed = if vals[4] + vals[5] >= 16.8 { let mut limit = max_speed; for i in 6..16 { let corner = (11.0 / vals[i].abs().max(0.001)).sqrt().clamp(16.0, max_speed); let distance = ((i - 5) as f64 * 10.0 - speed / 60.0).max(0.0); limit = limit.min((corner * corner + 2.0 * 10.0 * distance).sqrt()); } limit.clamp(16.0, max_speed) } else { (max_speed / (1.0 + curv_slowdown * max_curv)).clamp(min_target_speed, max_speed) };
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
