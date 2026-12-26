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

        let mut max_curv = 0.0_f64;
        for i in 6..12 { max_curv = max_curv.max(vals[i].abs()); }
        let lateral_fraction = ((lat_norm.abs() - 0.35) / 0.35).clamp(0.0, 1.0);
        let speed_floor = 14.5 - 2.0 * lateral_fraction;
        let target_speed = (34.0 / (1.0 + 420.0 * max_curv)).clamp(speed_floor, 34.0);

        let (throttle, brake) = if speed < target_speed {
            (((target_speed - speed) * 0.25).clamp(0.15, 1.0), 0.0)
        } else {
            (0.0, ((speed - target_speed) * 0.18).clamp(0.0, 1.0))
        };
        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() { break; }
        let _ = out.flush();
    }
}
