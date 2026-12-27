import "./Sidebar.css";
import { useContext, useEffect } from "react";
import { MyContext } from "./MyContext.jsx";
import {v1 as uuidv1} from "uuid";

function Sidebar() {
    const {allThreads, setAllThreads, currThreadId, setNewChat, setPrompt, setReply, setCurrThreadId, setPrevChats} = useContext(MyContext);

    const getAllThreads = async () => {
        try {
            const response = await fetch("http://localhost:8080/api/thread");
            const res = await response.json();
            setAllThreads(res.map(thread => ({threadId: thread.threadId, title: thread.title})));
        } catch(err) {
            console.log(err);
        }
    };

    useEffect(() => {
        getAllThreads();
    }, [currThreadId])

    const createNewChat = () => {
        setNewChat(true);
        setPrompt("");
        setReply(null);
        setCurrThreadId(uuidv1());
        setPrevChats([]);
    }

    const changeThread = async (newThreadId) => {
        setCurrThreadId(newThreadId);

        try {
            const response = await fetch(`http://localhost:8080/api/thread/${newThreadId}`);
            const res = await response.json();
            setPrevChats(res);
            setNewChat(false);
            setReply(null);
        } catch(err) {
            console.log(err);
        }
    }   

    const deleteThread = async (threadId) => {
        try {
            await fetch(`http://localhost:8080/api/thread/${threadId}`, {method: "DELETE"});
            setAllThreads(prev => prev.filter(thread => thread.threadId !== threadId));

            if(threadId === currThreadId) {
                createNewChat();
            }
        } catch(err) {
            console.log(err);
        }
    }

    return (
        <section className="sidebar">
            <div>
                <div className="sidebarTop">
                    <div className="brandLogo" aria-label="SigmaGPT">
                        <svg viewBox="0 0 48 48" role="img" aria-hidden="true">
                            <circle cx="24" cy="24" r="21" fill="#ffffff" />
                            <path d="M24 10c-6.2 0-11.2 4.8-11.2 10.8 0 1.2.2 2.4.6 3.5A10.8 10.8 0 0 0 24 38c2.2 0 4.3-.7 6-1.8l-2.1-3.6a7.2 7.2 0 0 1-3.9 1.1 7 7 0 0 1-6.8-5.4l10.5-6.1 2 3.4 3.3-1.9-2-3.4c-.1-5.6-3.2-10.3-7-10.3Zm-6.7 10.2c.8-3.8 3.6-6.5 6.7-6.5 3.7 0 6.7 3.6 6.7 8.1l-10.5 6.1a6.9 6.9 0 0 1-2.9-7.7Z" fill="#171717" />
                        </svg>
                    </div>
                    <button className="newChatButton" onClick={createNewChat} title="New chat" aria-label="New chat">
                        <i className="fa-solid fa-pen-to-square"></i>
                    </button>
                </div>

                <ul className="history">
                    {allThreads?.map((thread) => (
                        <li
                            key={thread.threadId}
                            onClick={() => changeThread(thread.threadId)}
                            className={thread.threadId === currThreadId ? "highlighted" : ""}
                        >
                            <span className="threadTitle">{thread.title}</span>
                            <button
                                type="button"
                                className="deleteThreadButton"
                                title="Delete chat"
                                aria-label={`Delete ${thread.title}`}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    deleteThread(thread.threadId);
                                }}
                            >
                                <i className="fa-solid fa-trash"></i>
                            </button>
                        </li>
                    ))}
                </ul>
            </div>

            <div className="sign">
                <p>By ApnaCollege &hearts;</p>
            </div>
        </section>
    )
}

export default Sidebar;