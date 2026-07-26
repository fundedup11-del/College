(async () => {
  try {
    const token = "eyJhbGciOiJFUzI1NiIsImtpZCI6IjAyMWZlOWNhLTk0OTEtNDVkNi05NWVkLTliMDU2NjNhMzgxZiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL254ZHh6d2hnZ3N6dm9sdG1kZmh6LnN1cGFiYXNlLmNvL2F1dGgvdjEiLCJzdWIiOiIxMzI3Njg2OC1kNDczLTQwYTItOThkMy05M2RjYzhiNzIyYWUiLCJhdWQiOiJhdXRoZW50aWNhdGVkIiwiZXhwIjoxNzg0MTYxMTY4LCJpYXQiOjE3ODQxNTc1NjgsImVtYWlsIjoibW5xb2Jpbmtvc2lAZ21haWwuY29tIiwicGhvbmUiOiIiLCJhcHBfbWV0YWRhdGEiOnsicHJvdmlkZXIiOiJlbWFpbCIsInByb3ZpZGVycyI6WyJlbWFpbCIsImxpbmtlZGluX29pZGMiXX0sInVzZXJfbWV0YWRhdGEiOnsiZW1haWwiOiJtbnFvYmlua29zaUBnbWFpbC5jb20iLCJlbWFpbF92ZXJpZmllZCI6dHJ1ZSwiZmFtaWx5X25hbWUiOiJOa29zaSIsImdpdmVuX25hbWUiOiJNbnFvYmkiLCJpc3MiOiJodHRwczovL3d3dy5saW5rZWRpbi5jb20vb2F1dGgiLCJsb2NhbGUiOiJlbl9VUyIsIm5hbWUiOiJNbnFvYmkgTmtvc2kiLCJwaG9uZV92ZXJpZmllZCI6ZmFsc2UsInBpY3R1cmUiOiJodHRwczovL21lZGlhLmxpY2RuLmNvbS9kbXMvaW1hZ2UvdjIvRDREMDNBUUdlcm5Zc0NmQll4US9wcm9maWxlLWRpc3BsYXlwaG90by1zaHJpbmtfMTAwXzEwMC9CNERaeFZRWmZmSVVBVS0vMC8xNzcwOTU2ODg5MzI3P2U9MTc4NTM2OTYwMFx1MDAyNnY9YmV0YVx1MDAyNnQ9dWUyS2pHY1BpMGFMOGJfWExlcXVNM2lwRVpkbFdhNU96TXZPeEMwblZCayIsInByb3ZpZGVyX2lkIjoiaFJhZXJGQWNkbiIsInJvbGUiOiJhZG1pbiIsInN1YiI6ImhSYWVyRkFjZG4ifSwicm9sZSI6ImF1dGhlbnRpY2F0ZWQiLCJhYWwiOiJhYWwxIiwiYW1yIjpbeyJtZXRob2QiOiJwYXNzd29yZCIsInRpbWVzdGFtcCI6MTc4NDE1NzU2OH1dLCJzZXNzaW9uX2lkIjoiODQzMDBhMzctYjgwNy00NWNiLTgxYjQtNmI1NDQ2N2NkYzUyIiwiaXNfYW5vbnltb3VzIjpmYWxzZX0.cAMKMFDC9zZY-OYxjZ49Mk2um3b-JDQ98ZZpr7O5TCDryNCiI9DnMytT4AoF1MhlMiq4WJ-ozTZnFVbyZvOZqQ";

    const res = await fetch("http://localhost:3000/api/ai/quiz", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        "x-dev-mock": "1",
      },
      body: JSON.stringify({ moduleId: "m-1783675686623", topic: "JavaScript closures", count: 5 }),
    });

    const text = await res.text();
    console.log("Status:", res.status);
    console.log("Body:", text);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
