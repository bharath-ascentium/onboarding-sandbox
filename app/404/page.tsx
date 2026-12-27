import React from "react";

const Custom404 = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 px-4">
      <div className="text-center max-w-md">
        {/* Error Code */}
        <h1 className="text-8xl font-bold text-gray-800 mb-4">404</h1>

        {/* Title */}
        <h2 className="text-2xl font-semibold text-gray-700 mb-2">
          404 - Page Not Found
        </h2>

        {/* Error message */}
        <p className="text-gray-600 mb-8">
          The page you are looking for doesn&apos;t exist or has been moved.
        </p>
      </div>
    </div>
  );
};

export default Custom404;
