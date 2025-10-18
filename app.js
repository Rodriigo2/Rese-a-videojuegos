import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

const server = express()
server.use(cors())
server.use(express.json())

server.get("/", (request,response)=>{
    response.json({status:"ok"})
})

const connectDb = async() => {
    await mongoose.connect("mongodb://localhost:27017/reseña-videojuegos")
    console.log("DB connected")
}

const gamesSchema = new mongoose.Schema({
    title: {type: String, required: true},
    genre: {type: String, required: true},
    platform: {type: String, required: true},
    rating: {type: Number, required: true}
}, {versionKey: false})

const usersSchema = new mongoose.Schema({
    email: {type: String, required: true, unique: true},
    password: {type: String, required: true}
}, {versionKey: false})

const Games = mongoose.model("Games", gamesSchema)
const User = mongoose.model("User", usersSchema)

const authMiddleware = (request, response, next) => {
    const token = request.headers.authorization
    if(!token){
        return response.status(401).json({status: 'error', message: 'No autorizado'})
    }
    const decoded = jwt.verify(token, "CLAVE_SECRETA")
    next()
}
server.post("/auth/register", async(request,response)=>{
    const body = request.body

    const user = await User.findOne({email: body.email})
    if(user){
        return response.status(400).json({menssage: 'El usuario ya existe'})
    }

    const emailRegex = /\S+@\S+\.\S+/;
    if(!emailRegex.test(body.email)) {
        return response.status(400).json({success: false, message: 'Email inválido'});
    }
    if(body.password.length < 6){
        return response.status(400).json({success: false, message: 'La contraseña debe tener al menos 6 caracteres'});
    }
    const hash = await bcrypt.hash(body.password,10)

    const newUser = new User({
        email: body.email,
        password: hash
    })

    await newUser.save()

    response.json({
    message: "Usuario creado correctamente",
    data: newUser
    })
})

server.post("/auth/login", async(request,response)=>{
    const body = request.body

    const user = await User.findOne({email: body.email})
    if(!user){
        return response.status(401).json({menssage: 'Usuario no encontrado, credenciales invalidas'})
    }

    const passwordValidada = await bcrypt.compare(body.password, user.password)
    if(!passwordValidada){
        return response.status(401).json({menssage: 'Usuario no encontrado, credenciales invalidas'})
    }
    
    const token = jwt.sign({id: user.id, email: user.email}, "CLAVE_SECRETA", {expiresIn: '1h'})

    response.json({
    message: "Login correcto",
    data: token
    })
})

server.get("/games",  async (request,response)=>{
    const games = await Games.find()
    if(games.length === 0){
        return response.status(404).json({error: 'No hay reseñas de videojuegos'})
    }
    response.json({
    success: true,
    message: "Lista de reseñas de videojuegos",
    data: games
    })
})

server.post("/games",authMiddleware,async(request,response)=>{
    const body = request.body
    const {title, genre, platform, rating} = body

    if(!title || !genre || !platform || !rating){
        return response.status(400).json({error: 'Todos los campos son obligatorios'})
    }
    const exists = await Games.findOne({ title: title, platform: platform });
    if (exists) {
        return response.status(400).json({
            success: false,
            message: `La reseña para el juego "${title}" en la plataforma "${platform}" ya existe.`,
        });
    }
    const newGame = new Games({
        title,
        genre,
        platform,
        rating,
    })
    
    await newGame.save()

    response.json({
    message: "Reseña creada correctamente",
    data: newGame
    })
    
})

server.patch("/games/:id",authMiddleware, async(request,response)=>{
    const body = request.body
    const id = request.params.id

    const updatedGame = await Games.findByIdAndUpdate(id, body, {new: true})

    if(!updatedGame){
        return response.status(404).json({error: 'Juego no encontrado'})
    }

    response.json({
    message: "Reseña editada correctamente",
    data: updatedGame
    })
})

server.delete("/games/:id",authMiddleware,async (request,response)=>{
    const id = request.params.id

    const deletedGame = await Games.findByIdAndDelete(id)

    if(!deletedGame){
        return response.status(404).json({error: 'Juego no encontrado'})
    }

    response.json({
    message: "Reseña eliminada correctamente",
    data: deletedGame
    })

})

server.listen(1111,()=>{
    connectDb()
    console.log('Server up on port 1111 http://localhost:1111')
})