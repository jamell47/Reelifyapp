
import './App.css'
import Video from './video'
import Account from './account'
import{BrowserRouter, Route, Routes, Navigate} from 'react-router-dom'
import Message from './message'
import Friend from './pages/friend'
import Notification from './pages/notification'
import Home from './home';
import Login from './login';
import Register from './register';
import Profile from './pages/profile';
// import AdminDash from '../adminDash'
// import Chat from './chat' 
// import Config from './config'



function App() {
  // const apiUrl = config.device.apiUrl;


  return (
    <>
    <BrowserRouter>
    <Routes>
      <Route path="/video" element={<Video/>}/>
      <Route path="/login" element={<Login/>}/>
      <Route path="/register" element={<Register/>}/>
      <Route path="/" element={<Register/>} />
      <Route path="/notification" element={<Notification/>}/>
      <Route path="/home" element={<Home/>}/>
      <Route path="/friend" element={<Friend/>}/>
      <Route path="/message" element={<Message/>}/>
      <Route path="/profile/:userId" element={<Profile/>}/>
      <Route path="/account" element={<Account/>}/>
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
    </BrowserRouter>
    </>
  
  ) 
}

export default App
