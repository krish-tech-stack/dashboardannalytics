from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
from faker import Faker
import random
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class Vendor(BaseModel):
    model_config = ConfigDict(extra="ignore")
    vendor_id: str
    vendor_name: str
    category: str

class Customer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    customer_id: str
    customer_name: str

class LineItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    item_id: str
    invoice_id: str
    item: str
    quantity: int
    price: float

class Payment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    payment_id: str
    invoice_id: str
    amount: float
    status: str
    payment_date: str

class Invoice(BaseModel):
    model_config = ConfigDict(extra="ignore")
    invoice_id: str
    vendor_id: str
    customer_id: str
    invoice_date: str
    total: float
    status: str

class ChatRequest(BaseModel):
    question: str

class ChatResponse(BaseModel):
    question: str
    generated_query: str
    results: List[Dict[str, Any]]
    explanation: str

# ==================== SEED DATA ====================

fake = Faker()

async def seed_database():
    """Seed the database with dummy data"""
    try:
        # Check if data already exists
        existing_invoices = await db.invoices.count_documents({})
        if existing_invoices > 0:
            logger.info("Database already seeded")
            return

        logger.info("Seeding database with dummy data...")

        # Create vendors
        categories = ["Supplies", "Operations", "Marketing", "Facilities", "Technology"]
        vendors = []
        for i in range(10):
            vendor = {
                "vendor_id": f"V{str(i+1).zfill(3)}",
                "vendor_name": [
                    "AcmeCorp", "Test Solutions", "PrimaryVitals", "DeskServices",
                    "OmegaUI", "Global Supply", "DataServices", "OmegaUI2",
                    "Phunix GmbH", "Tech Partners"
                ][i],
                "category": random.choice(categories)
            }
            vendors.append(vendor)
        await db.vendors.insert_many(vendors)

        # Create customers
        customers = []
        for i in range(5):
            customer = {
                "customer_id": f"C{str(i+1).zfill(3)}",
                "customer_name": fake.company()
            }
            customers.append(customer)
        await db.customers.insert_many(customers)

        # Create invoices and related data
        invoices = []
        line_items = []
        payments = []
        
        start_date = datetime(2024, 1, 1)
        
        for i in range(100):
            invoice_id = f"INV{str(i+1).zfill(3)}"
            vendor = random.choice(vendors)
            customer = random.choice(customers)
            invoice_date = start_date + timedelta(days=random.randint(0, 300))
            
            # Create line items for invoice
            num_items = random.randint(1, 5)
            invoice_total = 0
            for j in range(num_items):
                quantity = random.randint(1, 20)
                price = round(random.uniform(10, 500), 2)
                item_total = quantity * price
                invoice_total += item_total
                
                line_items.append({
                    "item_id": f"ITEM{str(len(line_items)+1).zfill(4)}",
                    "invoice_id": invoice_id,
                    "item": fake.catch_phrase(),
                    "quantity": quantity,
                    "price": price
                })
            
            invoice_total = round(invoice_total, 2)
            status = random.choices(["Paid", "Pending", "Overdue"], weights=[70, 20, 10])[0]
            
            invoices.append({
                "invoice_id": invoice_id,
                "vendor_id": vendor["vendor_id"],
                "customer_id": customer["customer_id"],
                "invoice_date": invoice_date.strftime("%Y-%m-%d"),
                "total": invoice_total,
                "status": status
            })
            
            # Create payment
            if status == "Paid":
                payment_date = invoice_date + timedelta(days=random.randint(5, 30))
                payments.append({
                    "payment_id": f"P{str(len(payments)+1).zfill(3)}",
                    "invoice_id": invoice_id,
                    "amount": invoice_total,
                    "status": "Completed",
                    "payment_date": payment_date.strftime("%Y-%m-%d")
                })
        
        await db.invoices.insert_many(invoices)
        await db.line_items.insert_many(line_items)
        await db.payments.insert_many(payments)
        
        logger.info(f"Seeded database with {len(vendors)} vendors, {len(customers)} customers, {len(invoices)} invoices")
        
    except Exception as e:
        logger.error(f"Error seeding database: {e}")
        raise

# ==================== API ENDPOINTS ====================

@api_router.get("/")
async def root():
    return {"message": "Analytics Dashboard API"}

@api_router.get("/stats")
async def get_stats():
    """Get overview statistics"""
    try:
        # Total spend YTD
        pipeline_total = [
            {"$match": {"status": "Paid"}},
            {"$group": {"_id": None, "total": {"$sum": "$total"}}}
        ]
        total_result = await db.invoices.aggregate(pipeline_total).to_list(1)
        total_spend = total_result[0]["total"] if total_result else 0
        
        # Total invoices
        total_invoices = await db.invoices.count_documents({})
        
        # Documents uploaded (using invoices count as proxy)
        documents_uploaded = await db.invoices.count_documents({})
        
        # Average invoice value
        avg_invoice = total_spend / total_invoices if total_invoices > 0 else 0
        
        # Calculate month-over-month changes (dummy values for now)
        return {
            "total_spend": round(total_spend, 2),
            "total_spend_change": "+8.2%",
            "total_invoices": total_invoices,
            "total_invoices_change": "+8.2%",
            "documents_uploaded": documents_uploaded,
            "documents_uploaded_change": "8",
            "average_invoice_value": round(avg_invoice, 2),
            "average_invoice_change": "+8.2%"
        }
    except Exception as e:
        logger.error(f"Error getting stats: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/invoice-trends")
async def get_invoice_trends():
    """Get monthly invoice trends"""
    try:
        pipeline = [
            {
                "$addFields": {
                    "date_obj": {"$dateFromString": {"dateString": "$invoice_date"}}
                }
            },
            {
                "$group": {
                    "_id": {
                        "year": {"$year": "$date_obj"},
                        "month": {"$month": "$date_obj"}
                    },
                    "invoice_count": {"$sum": 1},
                    "total_spend": {"$sum": "$total"}
                }
            },
            {"$sort": {"_id.year": 1, "_id.month": 1}}
        ]
        
        results = await db.invoices.aggregate(pipeline).to_list(100)
        
        months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        trends = []
        
        for result in results:
            month_name = months[result["_id"]["month"] - 1]
            trends.append({
                "month": month_name,
                "invoice_count": result["invoice_count"],
                "total_spend": round(result["total_spend"], 2)
            })
        
        return trends
    except Exception as e:
        logger.error(f"Error getting invoice trends: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/vendors/top10")
async def get_top_vendors():
    """Get top 10 vendors by spend"""
    try:
        pipeline = [
            {
                "$match": {"status": "Paid"}
            },
            {
                "$group": {
                    "_id": "$vendor_id",
                    "total_spend": {"$sum": "$total"}
                }
            },
            {"$sort": {"total_spend": -1}},
            {"$limit": 10},
            {
                "$lookup": {
                    "from": "vendors",
                    "localField": "_id",
                    "foreignField": "vendor_id",
                    "as": "vendor_info"
                }
            },
            {"$unwind": "$vendor_info"}
        ]
        
        results = await db.invoices.aggregate(pipeline).to_list(10)
        
        vendors = []
        for result in results:
            vendors.append({
                "vendor_name": result["vendor_info"]["vendor_name"],
                "total_spend": round(result["total_spend"], 2)
            })
        
        return vendors
    except Exception as e:
        logger.error(f"Error getting top vendors: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/category-spend")
async def get_category_spend():
    """Get spend by category"""
    try:
        pipeline = [
            {
                "$match": {"status": "Paid"}
            },
            {
                "$lookup": {
                    "from": "vendors",
                    "localField": "vendor_id",
                    "foreignField": "vendor_id",
                    "as": "vendor_info"
                }
            },
            {"$unwind": "$vendor_info"},
            {
                "$group": {
                    "_id": "$vendor_info.category",
                    "total_spend": {"$sum": "$total"}
                }
            }
        ]
        
        results = await db.invoices.aggregate(pipeline).to_list(100)
        
        categories = []
        for result in results:
            categories.append({
                "category": result["_id"],
                "total_spend": round(result["total_spend"], 2)
            })
        
        return categories
    except Exception as e:
        logger.error(f"Error getting category spend: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/cash-outflow")
async def get_cash_outflow():
    """Get cash outflow forecast"""
    try:
        # Get recent payment trends
        pipeline = [
            {
                "$addFields": {
                    "date_obj": {"$dateFromString": {"dateString": "$payment_date"}}
                }
            },
            {
                "$group": {
                    "_id": {
                        "year": {"$year": "$date_obj"},
                        "month": {"$month": "$date_obj"}
                    },
                    "total_amount": {"$sum": "$amount"}
                }
            },
            {"$sort": {"_id.year": -1, "_id.month": -1}},
            {"$limit": 4}
        ]
        
        results = await db.payments.aggregate(pipeline).to_list(4)
        
        # Create forecast data with time ranges
        time_ranges = ["0-7 days", "8-30 days", "31-60 days", "60+ days"]
        forecast = []
        
        for i, range_label in enumerate(time_ranges):
            if i < len(results):
                forecast.append({
                    "range": range_label,
                    "amount": round(results[i]["total_amount"], 2)
                })
            else:
                forecast.append({
                    "range": range_label,
                    "amount": 0
                })
        
        return forecast
    except Exception as e:
        logger.error(f"Error getting cash outflow: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/invoices")
async def get_invoices(search: Optional[str] = None, limit: int = 100):
    """Get invoices list with vendor details"""
    try:
        pipeline = [
            {
                "$lookup": {
                    "from": "vendors",
                    "localField": "vendor_id",
                    "foreignField": "vendor_id",
                    "as": "vendor_info"
                }
            },
            {"$unwind": "$vendor_info"},
            {"$sort": {"invoice_date": -1}},
            {"$limit": limit}
        ]
        
        if search:
            pipeline.insert(0, {
                "$match": {
                    "$or": [
                        {"invoice_id": {"$regex": search, "$options": "i"}},
                        {"vendor_id": {"$regex": search, "$options": "i"}}
                    ]
                }
            })
        
        results = await db.invoices.aggregate(pipeline).to_list(limit)
        
        invoices = []
        for result in results:
            invoices.append({
                "invoice_id": result["invoice_id"],
                "vendor": result["vendor_info"]["vendor_name"],
                "date": result["invoice_date"],
                "amount": round(result["total"], 2),
                "status": result["status"]
            })
        
        return invoices
    except Exception as e:
        logger.error(f"Error getting invoices: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/chat-with-data", response_model=ChatResponse)
async def chat_with_data(request: ChatRequest):
    """Handle natural language queries using Gemini AI"""
    try:
        # Initialize Gemini chat
        gemini_key = os.environ.get('GEMINI_API_KEY')
        if not gemini_key:
            raise HTTPException(status_code=500, detail="Gemini API key not configured")
        
        # System prompt for MongoDB query generation
        system_message = """You are a MongoDB query generator. Given a natural language question about invoice data, generate a MongoDB aggregation pipeline.
        
The database has these collections:
- invoices: invoice_id, vendor_id, customer_id, invoice_date, total, status
- vendors: vendor_id, vendor_name, category
- customers: customer_id, customer_name
- line_items: item_id, invoice_id, item, quantity, price
- payments: payment_id, invoice_id, amount, status, payment_date

Return ONLY a valid MongoDB aggregation pipeline as a Python list with proper Python syntax.
Use double quotes for keys and string values.
Example format: [{"$match": {"status": "Paid"}}, {"$group": {"_id": None, "total": {"$sum": "$total"}}}]

Important:
- Use None instead of null
- Use True/False instead of true/false
- All strings must use double quotes
- Return ONLY the Python list, no explanations or markdown"""
        
        chat = LlmChat(
            api_key=gemini_key,
            session_id="analytics-chat",
            system_message=system_message
        ).with_model("gemini", "gemini-2.0-flash")
        
        user_message = UserMessage(
            text=f"Generate a MongoDB aggregation pipeline for: {request.question}"
        )
        
        response = await chat.send_message(user_message)
        generated_query = response.strip()
        
        # Clean the query response
        if generated_query.startswith("```python"):
            generated_query = generated_query.replace("```python", "").replace("```", "").strip()
        elif generated_query.startswith("```"):
            generated_query = generated_query.replace("```", "").strip()
        
        # Try to execute the query
        try:
            pipeline = eval(generated_query)
            
            # Determine which collection to query (default to invoices)
            collection_name = "invoices"
            if "vendor" in request.question.lower():
                collection_name = "vendors"
            elif "payment" in request.question.lower():
                collection_name = "payments"
            elif "customer" in request.question.lower():
                collection_name = "customers"
            
            collection = db[collection_name]
            results = await collection.aggregate(pipeline).to_list(100)
            
            # Remove MongoDB _id from results
            for result in results:
                if "_id" in result:
                    result.pop("_id", None)
            
            explanation = f"Query executed successfully on '{collection_name}' collection. Found {len(results)} results."
            
        except Exception as exec_error:
            logger.error(f"Error executing generated query: {exec_error}")
            results = []
            explanation = f"Query generated but execution failed: {str(exec_error)}"
        
        return ChatResponse(
            question=request.question,
            generated_query=generated_query,
            results=results,
            explanation=explanation
        )
        
    except Exception as e:
        logger.error(f"Error in chat with data: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ==================== STARTUP EVENT ====================

@app.on_event("startup")
async def startup_event():
    """Seed database on startup"""
    await seed_database()

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)