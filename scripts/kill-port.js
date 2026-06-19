const { execSync } = require('child_process');

try {
  const port = process.env.PORT || 3010;
  console.log(`Checking for processes on port ${port}...`);
  if (process.platform === 'win32') {
    try {
      const stdout = execSync(`netstat -ano | findstr :${port}`).toString();
      const lines = stdout.split('\n');
      const pids = new Set();
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 5) {
          const pid = parts[parts.length - 1];
          if (pid && pid !== '0' && !isNaN(pid)) {
            pids.add(pid);
          }
        }
      }
      for (const pid of pids) {
        console.log(`Killing process ${pid} on port ${port}...`);
        try {
          execSync(`taskkill /F /PID ${pid}`);
        } catch (err) {
          // Ignore if process already exited
        }
      }
      if (pids.size > 0) {
        console.log(`Waiting 2s for port ${port} to release...`);
        try {
          execSync('powershell -Command "Start-Sleep -Seconds 2"');
        } catch (e) {}
      }
    } catch (e) {
      // findstr returns exit code 1 if no match, which is fine
    }
  } else {
    let killed = false;
    try {
      const pidOutput = execSync(`lsof -t -i:${port}`).toString().trim();
      if (pidOutput) {
        const pids = pidOutput.split(/\s+/).filter(Boolean);
        for (const pid of pids) {
          console.log(`Killing process ${pid} on port ${port}...`);
          try {
            execSync(`kill -9 ${pid}`);
          } catch (err) {
            // Ignore if already exited
          }
        }
        killed = true;
      }
    } catch (e) {
      // lsof returns exit code 1 if no match
    }
    if (killed) {
      console.log(`Waiting 2s for port ${port} to release...`);
      try {
        execSync('sleep 2');
      } catch (e) {}
    }
  }
} catch (err) {
  console.error('Error in kill-port script:', err.message);
}
process.exit(0);
