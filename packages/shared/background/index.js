import { initModel } from "@shared/lib/gemini-ai";

const MAX_RETRIES = 3;

async function decodeCaptcha(file) {
	if (file === undefined) {
		return { success: false, message: "Captcha not found" };
	}
	try {
		const model = initModel();

		const prompt =
			"You are a captcha solver. Look at this captcha image carefully. " +
			"Return ONLY the exact text/characters shown in the captcha image. " +
			"Do not add any explanation, spaces, or extra characters. " +
			"Output only the captcha text.";

		const image = {
			inlineData: {
				data: file.split(",")[1],
				mimeType: "image/png",
			},
		};
		const result = await model.generateContent([prompt, image]);
		const text = result.response.text().replace(/\s+/g, "").trim();
		if (!text) {
			return { success: false, message: "Empty captcha result" };
		}
		return {
			success: true,
			message: "Captcha solved",
			data: { text },
		};
	} catch (error) {
		return { success: false, message: "Error occurred while solving captcha" };
	}
}

async function solveCaptchaWithRetry(imageData) {
	for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
		const res = await decodeCaptcha(imageData);
		if (res.success && res.data.text) {
			return {
				success: true,
				message: "Captcha solved",
				data: { captcha: res.data.text },
			};
		}
		if (attempt < MAX_RETRIES) {
			await new Promise((resolve) => setTimeout(resolve, 500));
		}
	}
	return { success: false, message: "Failed after multiple attempts" };
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
	if (request.action === "SOLVE_CAPTCHA") {
		const captchaImage = request.captchaImage;

		if (captchaImage) {
			solveCaptchaWithRetry(captchaImage).then((result) => {
				sendResponse(result);
			});
		} else {
			const promise = new Promise((resolve, reject) =>
				chrome.tabs.captureVisibleTab(
					null,
					{ format: "png" },
					async (screenshotDataUrl) => {
						const result =
							await solveCaptchaWithRetry(screenshotDataUrl);
						if (result.success) {
							resolve(result);
						} else {
							reject(result.message);
						}
					},
				),
			);
			promise.then((result) => {
				sendResponse(result);
			});
			promise.catch(() => {
				sendResponse({
					success: false,
					message: "Error occurred while solving captcha",
				});
			});
		}
	}

	return true;
});
