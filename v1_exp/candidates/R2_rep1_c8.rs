use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());

    let kp_lat: f64 = 0.45;
    let kp_head: f64 = 1.20;
    let max_speed: f64 = 37.0;
    let curv_slowdown: f64 = 460.0;
    let brake_gain: f64 = 0.18;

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

        let mut max_curv = 0.0_f64;
        for i in 6..12 {
            max_curv = max_curv.max(vals[i].abs());
        }

        let steer = (-kp_lat * lat_norm - kp_head * head_err).clamp(-1.0, 1.0);
        let target_speed =
            (max_speed / (1.0 + curv_slowdown * max_curv)).clamp(10.0, max_speed);

        let nearest_curv = vals[6].abs();
        let mut exit_curv = 0.0_f64;
        for i in 7..12 {
            exit_curv = exit_curv.max(vals[i].abs());
        }
        let exiting = nearest_curv > exit_curv
            && lat_norm.abs() < 0.5
            && head_err.abs() < 0.15;
        let exit_target =
            (max_speed / (1.0 + curv_slowdown * exit_curv)).clamp(10.0, max_speed);
        let acceleration_target = if exiting {
            target_speed + (exit_target - target_speed).min(1.0)
        } else {
            target_speed
        };

        let (throttle, brake) = if speed < acceleration_target {
            (
                ((acceleration_target - speed) * 0.35).clamp(0.15, 1.0),
                0.0,
            )
        } else {
            (
                0.0,
                ((speed - target_speed) * brake_gain).clamp(0.0, 1.0),
            )
        };

        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() {
            break;
        }
        let _ = out.flush();
    }
}
