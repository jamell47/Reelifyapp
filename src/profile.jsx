import { useState } from 'react';
import logo from './pinter.jpg';



function Profile(){

    
const [email, setEmail]= useState(null);
const [username,setUsername]= useState('username');
const[isEdting,setIsEditing]=useState(false);

const handleEdit =()=>{
    setIsEditing(true);
};
const handleSave =(e)=>{
    e.preventDefault();
    console.log('Updated email:',email);
    console.log('updated username:',username);
    setIsEditing(false);
};
    return(

        <div className="me">
                    {isEdting ?(
                    <form onSubmit={handleSave}>
                        <label>
                            Email:


                            <input type='email' value={email} onChange={(e)=>setEmail(e.target.value)}/>
                        </label><br></br>
                        <label>
                            Username:
                            <input type='text' value={username} onChange={(e)=>setUsername(e.target.value)}/></label><br/>
                            <button type='submit'>save</button>
                            <button type='button' onClick={()=>setIsEditing(false)}>cancel</button>
                        
                    </form>

                ):(
                    <div>
                    <p>Email:{email}</p>
                    <p>Username:{username}</p>
                    <button onClick={handleEdit}>Edit</button>
                    </div>
                    )};
                
            <div className="meProfile">
                <img src={logo} alt="profile" className='circle-image'/>
                <p style={{color:'white',fontSize:'25px',alignContent:'center',paddingLeft:'60px'}}>Dennislasty@gmail.com</p>

            </div>
        
        </div>
    );
}

export default Profile