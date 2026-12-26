use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());
    let lateral_accel: f64 = 17.0;
    let braking_accel: f64 = 10.0;
    let max_speed: f64 = 40.0;
    let feedforward: f64 = 6.0;
    let lat_gain: f64 = 0.30;
    let head_gain: f64 = 1.2;
    let velocity_gain: f64 = 0.05;
    let lookahead_factor: f64 = 0.65;

    for line in stdin.lock().lines() {
        let line = match line { Ok(s) => s, Err(_) => break };
        let vals: Vec<f64> = line.split_whitespace().filter_map(|s| s.parse::<f64>().ok()).collect();
        if vals.len() < 16 || vals[..16].iter().any(|x| !x.is_finite()) { continue; }
        let lat = vals[0];
        let head = vals[1];
        let speed = vals[2].max(0.0);
        let lateral_velocity = vals[3];
        let mut target = max_speed;
        for i in 0..10 {
            let curvature = vals[6 + i].abs().max(0.0001);
            let corner_speed_sq = lateral_accel / curvature;
            let distance = (10.0 * (i + 1) as f64 - 5.0).max(0.0);
            let current_curvature = vals[6].abs();
            let grip_fraction = (speed * speed * current_curvature / lateral_accel).clamp(0.0, 1.0);
            let available_braking = braking_accel * (1.0 - 0.5 * grip_fraction * grip_fraction).sqrt();
            let reachable = (corner_speed_sq + 2.0 * available_braking * distance).sqrt();
            target = target.min(reachable);
        }
        let lookahead = (speed * lookahead_factor).clamp(10.0, 40.0);
        let index = (lookahead / 10.0 - 1.0).clamp(0.0, 8.999);
        let lower = index.floor() as usize;
        let fraction = index - lower as f64;
        let curvature = vals[6 + lower] * (1.0 - fraction) + vals[7 + lower] * fraction;
        let steer = (feedforward * curvature - lat_gain * lat - head_gain * head - velocity_gain * lateral_velocity).clamp(-1.0, 1.0);
        let error = target - speed;
        let (throttle, brake) = if error > 0.0 {
            ((0.17 + 0.3 * error).clamp(0.0, 1.0), 0.0)
        } else {
            (0.0, (-0.2 * error).clamp(0.0, 1.0))
        };
        if writeln!(out, "{:.5} {:.5} {:.5}", throttle, brake, steer).is_err() { break; }
        if out.flush().is_err() { break; }
    }
}