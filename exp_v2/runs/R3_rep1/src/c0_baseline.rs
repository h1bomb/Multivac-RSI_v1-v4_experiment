use std::io::{self, BufRead, Write};

// Frozen Rule Baseline Driver (Group A & starting point for Group B/C)
// Observation (16 floats):
//   0: lat_norm (-1..1 inside track, + = left of center)
//   1: head_err (rad, + = pointing left of track)
//   2: speed (m/s)
//   3: lat_vel (m/s lateral slip)
//   4: left_dist (m)
//   5: right_dist (m)
//   6..15: curvature ahead at 10m, 20m, ..., 100m (rad/m)
// Output (3 floats): throttle [0,1], brake [0,1], steering [-1,1]

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());

    // Pre-declared tunable parameters (used by Group B random search)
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

        // Max curvature in near-to-mid lookahead (10m..60m)
        let mut max_curv = 0.0_f64;
        for i in 6..12 {
            let c = vals[i].abs();
            if c > max_curv {
                max_curv = c;
            }
        }

        // Simple proportional steering toward centerline
        let steer = (-kp_lat * lat_norm - kp_head * head_err).clamp(-1.0, 1.0);

        // Simple curvature-based target speed
        let target_speed = (max_speed / (1.0 + curv_slowdown * max_curv)).clamp(10.0, max_speed);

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
