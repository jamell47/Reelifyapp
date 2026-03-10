import React,{useState,useEffect} from 'react';
import {WebSpeechRecognition} from 'web-speech-api';
import {Dialogflow} from 'dialogflow';


const Chat =()=>{
    const[transcript,setTranscript]=useState("");
    const[response,setResponse]=useState("");

useEffect(()=>{
    const recognition =new WebSpeechRecognition();
    recognition.onresult=(event)=>{
        const transcript =event.results[0].transcript;
        setTranscript(transcript);
        handleUserInput(transcript);
    };
    recognition.start();
},[]);
const handleUserInput = async (transcript)=>{
    const dialogflow = new Dialogflow();
    const response = await dialogflow.textRequest(transcript);
    setResponse(response.result.fulfillment.speech);
    speakResponse(response.result.fulfillment.speech);
};
const speakResponse =(response)=>{
    const utterance = new SpeechSynthesisUtterance(response);
    utterance.lang='en-US';
    utterance.rate=1;
    utterance.pitch=1;
    speechSynthesis.speak(utterance);
};
return(
    <div>
        <p>Transcript:{transcript}</p>
        <p>Response:{response}</p>
    </div>
) ;  
};
export default Chat;
