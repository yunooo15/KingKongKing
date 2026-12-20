const express = require('express');
const path = require('node:path');

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(express.static(path.join(__dirname, 'public')));

app.listen(port, '127.0.0.1', (error) => {
  if (error) {
    console.error('Unable to start KingKongKing:', error.message);
    process.exitCode = 1;
    return;
  }
  console.log('KingKongKing: http://localhost:' + port);
});
