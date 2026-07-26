const http = require('http');
const server = http.createServer((req, res) => {
  res.end('Hello from test server');
});
server.listen(3005, () => {
  console.log('Server listening on port 3005');
});
