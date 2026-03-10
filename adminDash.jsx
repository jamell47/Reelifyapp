import Wrld11 from 'Wrld'


function AdminDash(){
    return(
        <div className="admin">
            <video 
              autoPlay
              loop
              muted
              style={{position:'absolute',top:'50%',left:'50%',transform:'translate(-50%,-50%)',minWidth:'100%',minHeight:'100%',objectFit:'cover'}}
              >
                <source src={Wrld11}type='video/mp4'/>
              </video>
            <h1><span style={{color:"orange"}}>ADMIN </span>PANEL</h1>


        </div>    
    )
}


export default AdminDash;
