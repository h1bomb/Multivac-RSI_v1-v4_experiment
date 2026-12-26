use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());

    let kp_lat: f64 = 0.45;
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
        if vals.len() < 16 {
            continue;
        }
        let lat_norm = vals[0];
        let head_err = vals[1];
        let speed = vals[2];

        let mut max_curv = 0.0_f64;
        for i in 6..12 {
            let c = vals[i].abs();
            if c > max_curv {
                max_curv = c;
            }
        }

        let steer = (-kp_lat * lat_norm - kp_head * head_err).clamp(-1.0, 1.0);
        let mut target_speed = max_speed;
        for i in 6..12 {
            let corner_speed = (max_speed / (1.0 + curv_slowdown * vals[i].abs())).clamp(10.3, max_speed);
            let distance = ((i - 6) as f64) * 10.0;
            target_speed = target_speed.min((corner_speed * corner_speed + 2.0 * 0.50 * distance).sqrt());
        }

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
