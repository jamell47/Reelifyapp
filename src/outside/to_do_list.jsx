import React,{useState} from 'react';
function ToDoList(){
    const [tasks ,setTasks] = useState([]);
    const [newTask, setNewTask] = useState('');

    const handleAddTask =()=>{
        if (newTask.trim()!==''){
            setTasks([...tasks,{id:Date.now(),
                text:newTask,completed:false}]);
                setNewTask('');
        }
    };
    const handleToggleCompleted =(id)=>{
        setTasks(tasks.map((task)=>
            task.id ===id ?{...task, completed :!
                task.completed}:task));
    };

    const handleDeleteTask =(id) =>{
        setTasks(tasks.filter((task)=>task.id!==id));
    };
    return(
        <div>
             <h1>My To Do List</h1>
        <div className='todo'>
           
            <input type='text' value={newTask} onChange={(e)=>setNewTask(e.target.value)} placeholder='Add task'/>
            <button onClick={handleAddTask}>Add Task</button>
            <ul>
                {tasks.map((task)=>(
                    <li key={task.id} style={{textDecoration:task.completed? 'line-through':'none'}}>
                        <input type='checkbox' checked= {task.completed}  onChange={()=> handleToggleCompleted(task.id)}/>
                        <span>{task.text}</span>
                        <button onClick={()=> handleDeleteTask(task.id)}>Delete</button>
                    </li>
                ))}
            </ul>
        </div>
        </div>
    );
}

export default ToDoList;