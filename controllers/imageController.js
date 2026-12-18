import axios from "axios";
import FormData from "form-data";

// Upload Base64 Image to ImgBB
export const uploadImage = async (req, res) => {
  try {
    const { image } = req.body;

    if (!image || typeof image !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide a Base64 image",
      });
    }

    const apiKey = process.env.IMGBB_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        message: "Image upload configuration is missing",
      });
    }

    // Remove Base64 prefix if present
    const base64Image = image.replace(
      /^data:image\/\w+;base64,/,
      ""
    );

    const formData = new FormData();
    formData.append("image", base64Image);

    const response = await axios.post(
      `https://api.imgbb.com/1/upload?key=${apiKey}`,
      formData,
      {
        headers: formData.getHeaders(),
      }
    );

    return res.status(200).json({
      success: true,
      message: "Image uploaded successfully",
      imageUrl: response.data.data.url,
      deleteUrl: response.data.data.delete_url,
    });
  } catch (error) {
    console.error(
      "Image Upload Error:",
      error.response?.data || error.message
    );

    return res.status(500).json({
      success: false,
      message: "Image upload failed",
    });
  }
};
