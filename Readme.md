CaterPro – Backend API

CaterPro Backend is a RESTful API built for the CaterPro Catering Service Management Platform. It handles authentication, user management, catering packages, categories, bookings, payments, reviews, image uploads, and AI-powered package recommendations.

Features

Authentication and Authorization
User authentication with Better Auth.
JWT-based API authentication.
Role-based access control.
Supported roles: Customer, Manager, and Admin.
Account activation and deactivation.
Package Management
Create, read, update, and delete catering packages.
Public package listing with search and filtering.
Category-based filtering.
Price sorting and pagination.
Manager-specific package management.
Admin access to all packages, including unavailable packages.
Package availability and featured status management.
Prevent deletion of packages with existing bookings.
Category Management
Create and manage catering categories.
Update and delete categories.
Active and inactive category management.
Booking Management
Create customer bookings.
View and manage bookings.
Update booking status.
Track event preparation and progress.
Support booking payment workflow.
Payment Management
Stripe payment integration.
Checkout session creation.
Stripe webhook handling.
Payment status updates.
Transaction history.
AI Assistant
Gemini AI integration.
Catering package recommendations.
Guest-count-based package suggestions.
Review Management
Customers can submit reviews.
One review per booking.
Public review listing.
Customer-specific review history.
Image Upload
Image upload integration using ImgBB.

Technologies Used

Node.js
Express.js
MongoDB
Mongoose
Better Auth
JWT
Stripe
Google Gemini AI
ImgBB API
CORS