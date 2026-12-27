import { Request, Response } from "express";
import axios from "axios";

const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_API_KEY;

export const autocompletePlace = async (req: Request, res: Response) => {
  const { input } = req.query;

  if (!input || typeof input !== "string") {
    return res.status(400).json({ error: "Missing or invalid input parameter" });
  }

  try {
    // 1. Use Places Autocomplete API to get predictions
    const autocompleteUrl = `https://maps.googleapis.com/maps/api/place/autocomplete/json`;
    interface AutocompleteResponse {
      predictions: Array<{ description: string; place_id: string }>;
      status: string;
    }

    const autocompleteResponse = await axios.get<AutocompleteResponse>(autocompleteUrl, {
      params: {
        input,
        key: GOOGLE_MAPS_API_KEY,
        components: "country:IN", // restrict to India
      },
    });

    const predictions = autocompleteResponse.data.predictions;
    if (!predictions.length) {
      return res.json({ predictions: [] });
    }

    // Optionally, get details for the first prediction
    const placeId = predictions[0].place_id;
    const detailsUrl = `https://maps.googleapis.com/maps/api/place/details/json`;
    const detailsResponse = await axios.get(detailsUrl, {
      params: {
        place_id: placeId,
        key: GOOGLE_MAPS_API_KEY,
      },
    });

    const result = (detailsResponse.data as { result: any }).result;
    const latLng = result.geometry?.location;

    // Return predictions and first place details
    const responseData = {
      predictions: predictions.map((p: any) => p.description),
      firstPlace: {
        description: predictions[0].description,
        latLng,
      },
      statusCode: 200
    };
    res.status(200).json(responseData);
  } catch (error: any) {
    console.error("Error searching place:", error.response?.data || error.message);
    res.status(500).json({ error: error.response?.data || error.message });
  }
};
