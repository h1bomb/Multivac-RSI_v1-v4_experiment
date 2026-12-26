use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());
    let kp_lat: f64 = 0.45;
    let kp_head: f64 = 1.20;
    let max_speed: f64 = 52.0;
    let brake_gain: f64 = 0.18;

    for line_res in stdin.lock().lines() {
        let line = match line_res { Ok(l) => l, Err(_) => break };
        let tokens: Vec<&str> = line.split_whitespace().collect();
        if tokens.len() != 16 { continue; }
        let vals: Vec<f64> = match tokens.iter().map(|s| s.parse::<f64>()).collect::<Result<Vec<_>, _>>() {
            Ok(v) => v,
            Err(_) => continue,
        };
        if vals.iter().any(|v| !v.is_finite()) { continue; }
        let lat_norm = vals[0].clamp(-1.0, 1.0);
        let head_err = vals[1].clamp(-10.0, 10.0);
        let speed = vals[2].clamp(0.0, 1000.0);
        let steer = (-kp_lat * lat_norm - kp_head * head_err + 20.0 * (0.50 * vals[6].clamp(-1.0, 1.0) + 0.50 * vals[7].clamp(-1.0, 1.0))).clamp(-1.0, 1.0);
        let mut target_speed = max_speed;
        for i in 0..10 {
            let corner_speed = (65.0 / vals[6 + i].abs().max(0.001)).sqrt().min(max_speed);
            let reachable = (corner_speed * corner_speed + 2.0 * 6.0 * (10.0 * i as f64)).sqrt();
            target_speed = target_speed.min(reachable);
        }
        let (throttle, brake) = if speed < target_speed {
            (((target_speed - speed) * 0.25).clamp(0.15, 1.0), 0.0)
        } else {
            (0.0, ((speed - target_speed) * brake_gain).clamp(0.0, 1.0))
        };
        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() { break; }
        let _ = out.flush();
    }
}
