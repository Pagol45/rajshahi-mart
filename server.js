const express=require('express');
const Database=require('better-sqlite3');
const path=require('path');
const app=express(), db=new Database('store.db');
app.use(express.json());
app.use(express.static(path.join(__dirname,'public')));
db.exec(`CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT, category TEXT, price REAL, image TEXT, description TEXT, stock INTEGER DEFAULT 20);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT, customer TEXT, phone TEXT, address TEXT, payment TEXT, items TEXT, total REAL, status TEXT DEFAULT 'Pending', created_at TEXT DEFAULT CURRENT_TIMESTAMP);`);
const count=db.prepare('SELECT COUNT(*) n FROM products').get().n;
if(!count){const p=db.prepare('INSERT INTO products(name,category,price,image,description,stock) VALUES(?,?,?,?,?,?)');
[['Everyday Backpack','Fashion',1250,'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600','A practical everyday backpack.',20],['Wireless Headphones','Electronics',1890,'https://images.unsplash.com/photo-150観?w=600','Wireless audio for everyday use.',15],['Ceramic Mug Set','Home',650,'https://images.unsplash.com/photo-1511920170033-f8396924c348?w=600','Simple ceramic mug set.',30],['Sports Shoes','Fashion',2200,'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600','Comfortable everyday sports shoes.',12],['Desk Lamp','Home',990,'https://images.unsplash.com/photo-150 iluminação?w=600','Modern desk lamp.',10],['Smart Watch','Electronics',2750,'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600','Smart watch for daily use.',8]].forEach(x=>p.run(...x));}
app.get('/api/products',(req,res)=>res.json(db.prepare('SELECT * FROM products ORDER BY id DESC').all()));
app.post('/api/orders',(req,res)=>{const {customer,phone,address,payment,items,total}=req.body;if(!customer||!phone||!address||!Array.isArray(items)||!items.length)return res.status(400).json({error:'Please complete all checkout fields.'});if(!['COD','bKash','Nagad'].includes(payment))return res.status(400).json({error:'Invalid payment method.'});const info=db.prepare('INSERT INTO orders(customer,phone,address,payment,items,total) VALUES(?,?,?,?,?,?)').run(customer,phone,address,payment,JSON.stringify(items),Number(total));res.json({ok:true,orderId:info.lastInsertRowid,message:'Order received. Payment is not collected by this demo.'});});
function admin(req,res,next){if(req.headers['x-admin-password']!== (process.env.ADMIN_PASSWORD||'change-this-password'))return res.status(401).json({error:'Unauthorized'});next();}
app.get('/api/orders',admin,(req,res)=>res.json(db.prepare('SELECT * FROM orders ORDER BY id DESC').all()));
app.patch('/api/orders/:id',admin,(req,res)=>{db.prepare('UPDATE orders SET status=? WHERE id=?').run(req.body.status,req.params.id);res.json({ok:true});});
app.post('/api/products',admin,(req,res)=>{const {name,category,price,image,description,stock}=req.body;if(!name||!category||!price)return res.status(400).json({error:'Name, category and price required'});const r=db.prepare('INSERT INTO products(name,category,price,image,description,stock) VALUES(?,?,?,?,?,?)').run(name,category,price,image||'',description||'',stock||0);res.json({id:r.lastInsertRowid});});
app.delete('/api/products/:id',admin,(req,res)=>{db.prepare('DELETE FROM products WHERE id=?').run(req.params.id);res.json({ok:true});});
app.listen(process.env.PORT||3000,()=>console.log('Rajshahi-Mart running on http://localhost:'+(process.env.PORT||3000)));
