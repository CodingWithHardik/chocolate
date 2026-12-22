"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface Request {
  id: string;
  name: string;
  email: string;
  cdnLink: string;
  task_title: string;
  task_description: string;
}

export default function Page() {
  const [reqs, setReqs] = useState<Request[]>([]);

  useEffect(() => {
    fetch("/api/requests")
      .then((res) => res.json())
      .then(setReqs);
  }, []);

  return (
    <div>
      {reqs.map(({ id, task_title, task_description }) => (
        <Link key={id} href={`/rendered/${id}`}>
          <h2>{task_title}</h2>
          <h3>{task_description}</h3>
        </Link>
      ))}
    </div>
  );
}
