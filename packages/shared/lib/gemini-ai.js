import { GoogleGenerativeAI } from "@google/generative-ai";

function initModel(apiKey) {
	const key = apiKey || "AIzaSyBLKNgAbOdeNg2ffIWVV3SaTZSIQdK4-bM";
	const genAI = new GoogleGenerativeAI(key);
	const model = genAI.getGenerativeModel({
		model: "gemini-2.0-flash",
	});
	return model;
}
export { initModel };
