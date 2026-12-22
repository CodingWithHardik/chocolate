import Link from 'next/link'

export default function Page() {
    let [reqs, setReqs] = useState([]);

    function get_reqs() =>  {
        // api stuff
    }

    return (
        <div>
            {reqs.map(({id, name, email, email, cdnLink, task_title, task_description})=> {
                <Link classname="" href={`/rendered/${id}`}>
                    <h2>{task_title}</h2>
                    <h23{task_description}</h3>
                </Link>
            })}
        </div>
  )
}
