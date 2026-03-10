import React,{useState } from 'react'
import TikTokButton from './TikTokButton';
function video(){
    const [count,setCount]=useState(0);
    const[hasCounted,setHasCounted] =useState(false);
    const handleClick=()=>{
        if (!hasCounted){
            setCount(count + 1);
            setHasCounted(true)
        }else{
            setCount(count - 1);
            setHasCounted(false);
        }
    };
  

    const FollowButton =()=>{
        return(
            <TikTokButton type="follow">follow<br/>+</TikTokButton>
        );
    };
    const LikeButton =()=>{
        return(
            <TikTokButton type="like" onClick={handleClick}>
                <i className='fa fa-heart'/>
                like<br/>{count}
            </TikTokButton>
        );
    };


    const ShareButton =()=>{
        return(
            <TikTokButton type="share">
                <i className='fa fa-share'/>
                share
            </TikTokButton>
        );
    };

    const CommentButton=()=>{
        return(
            <TikTokButton type="comment">
                <i className='fa fa-comment'/>
                comment
            </TikTokButton>
        )
    }


    return(
        <div className="video1" > 
            <h1 style={{fontSize:'60px',color:'white'}}>Reelify</h1>
            <div>
                <LikeButton/>
                <CommentButton/>
                <FollowButton/>
                <ShareButton/>

            <div className="list">
                <div className='footer'>
                    <a href='home' style={{color:"white"}}>home</a>
                    <button style={{borderRadius:'7px',paddingRight:'8px'}}>comments</button>
                    <button style={{borderRadius:'7px'}}>upload</button>
                    <a href='profile' style={{color:'white'}}>me</a>
                </div>
            </div> 
            </div>    
            </div>             
    )
    
}


export default video;