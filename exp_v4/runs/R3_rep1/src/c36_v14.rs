use std::io::{self, BufRead, Write};

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());
    let lateral_accel: f64 = 18.0;
    let braking_accel: f64 = 12.0;
    let drive_accel: f64 = 8.0;
    let grip_accel: f64 = 24.0;
    let max_speed: f64 = 40.0;
    let feedforward: f64 = 8.0;
    let lat_gain: f64 = 0.30;
    let head_gain: f64 = 1.2;
    let velocity_gain: f64 = 0.05;
    let lookahead_factor: f64 = 0.65;
    let use_profile = false;

    for line in stdin.lock().lines() {
        let line = match line { Ok(s) => s, Err(_) => break };
        let vals: Vec<f64> = line.split_whitespace().filter_map(|s| s.parse::<f64>().ok()).collect();
        if vals.len() < 16 || vals[..16].iter().any(|x| !x.is_finite()) { continue; }
        let lat = vals[0];
        let head = vals[1];
        let speed = vals[2].max(0.0);
        let lateral_velocity = vals[3];
        let mut target = max_speed;
        if use_profile {
            // Nodes are 5 m ahead, then at 10 m intervals. The first curvature
            // sample is used for the unsampled 5 m node. Grip is an effective
            // acceleration estimate, not a measured tire coefficient.
            let mut k = [0.0_f64; 11];
            k[0] = vals[6].abs();
            for i in 0..10 { k[i + 1] = vals[6 + i].abs(); }
            let mut v = [max_speed; 11];
            for i in 0..11 {
                v[i] = (lateral_accel / k[i].max(0.0001)).sqrt().min(max_speed);
            }
            // Conservative backward braking pass. Estimate lateral load at the
            // faster end of each segment and retain a small capacity floor.
            for i in (0..10).rev() {
                let lateral = v[i + 1] * v[i + 1] * k[i].max(k[i + 1]);
                let ratio = (lateral / grip_accel).clamp(0.0, 0.98);
                let available = braking_accel * (1.0 - ratio * ratio).sqrt().max(0.2);
                v[i] = v[i].min((v[i + 1] * v[i + 1] + 20.0 * available).sqrt());
            }
            // Forward pass prevents assuming instantaneous acceleration between
            // curvature samples; the current speed anchors the first segment.
            let lateral = speed * speed * k[0];
            let ratio = (lateral / grip_accel).clamp(0.0, 0.98);
            let available = drive_accel * (1.0 - ratio * ratio).sqrt().max(0.2);
            let mut reachable = (speed * speed + 10.0 * available).sqrt();
            for i in 0..11 {
                if i > 0 {
                    let lateral = reachable * reachable * k[i - 1].max(k[i]);
                    let ratio = (lateral / grip_accel).clamp(0.0, 0.98);
                    let available = drive_accel * (1.0 - ratio * ratio).sqrt().max(0.2);
                    reachable = (reachable * reachable + 20.0 * available).sqrt();
                }
                reachable = reachable.min(v[i]);
            }
            target = v[0];
            // If a future braking constraint is already unreachable, apply its
            // backward-propagated limit at the first node rather than assuming
            // the forward pass can repair the trajectory.
            let _ = reachable;
        } else {
            for i in 0..10 {
                let curvature = vals[6 + i].abs().max(0.0001);
                let corner_speed_sq = lateral_accel / curvature;
                let distance = (10.0 * (i + 1) as f64 - 5.0).max(0.0);
                let reachable = (corner_speed_sq + 2.0 * braking_accel * distance).sqrt();
                target = target.min(reachable);
            }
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
