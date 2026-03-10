import React from 'react';
const TikTokButton =({children,onClick,type}) =>{
    return(
        <button className={`tiktok-button ${type}`}onClick={onClick}>
            {children}
        </button>

    );
};

export default TikTokButton;