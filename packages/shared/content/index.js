import "./index.css";

function captchaImageToBase64() {
	const captchaImage = document.querySelector('img[alt="Captcha"]');
	if (!captchaImage) return null;
	try {
		const canvas = document.createElement("canvas");
		canvas.width = captchaImage.naturalWidth || captchaImage.width;
		canvas.height = captchaImage.naturalHeight || captchaImage.height;
		const ctx = canvas.getContext("2d");
		ctx.drawImage(captchaImage, 0, 0);
		return canvas.toDataURL("image/png");
	} catch (e) {
		return null;
	}
}

async function scrollToCaptcha() {
	const captchaImage = document.querySelector('img[alt="Captcha"]');
	if (captchaImage) {
		captchaImage.scrollIntoView({});
		await new Promise((resolve) => setTimeout(resolve, 400));
		return { success: true, message: "Captcha found and scrolled." };
	} else {
		return { success: false, message: "Captcha not found" };
	}
}

const selectAll = (ranked, checkboxValue) => {
	if (checkboxValue === true) {
		var textAreas = document.querySelectorAll("textarea");
		textAreas.forEach(function (textArea) {
			textArea.innerHTML = "ko có";
		});
	}

	let radioButtons = document.querySelectorAll('input[type="radio"]');
	let groupCounts = {};
	let groupTotals = {};

	for (let i = 0; i < radioButtons.length; i++) {
		let radioButton = radioButtons[i];
		if (radioButton.name && radioButton.name !== "") {
			groupTotals[radioButton.name] =
				(groupTotals[radioButton.name] || 0) + 1;
		}
	}

	for (let i = 0; i < radioButtons.length; i++) {
		let radioButton = radioButtons[i];
		if (radioButton.name && radioButton.name !== "") {
			groupCounts[radioButton.name] =
				(groupCounts[radioButton.name] || 0) + 1;
			if (groupCounts[radioButton.name] === ranked) {
				radioButton.checked = true;
			}
		}
	}

	var selectElements = document.querySelectorAll("select");
	selectElements.forEach(function (selectEl) {
		if (selectEl.options.length > 0) {
			selectEl.value = selectEl.options[selectEl.options.length - 1].value;
		}
	});

	var textInputs = document.querySelectorAll(
		'input[type="text"]:not([id*="captcha"]):not([name*="captcha"])',
	);
	textInputs.forEach(function (input) {
		var captchaImg = input.closest("div")?.querySelector('img[alt="Captcha"]');
		if (!captchaImg && !input.value) {
			input.value = "ko có";
		}
	});
};

function showCaptchaOverlay() {
	const overlay = document.createElement("div");
	overlay.id = "captcha-overlay";

	overlay.innerHTML = `
<div class="message">
  <div class="message__loader"></div> 
  <p class="message__text">Mẹo: Bạn không cần phải thao tác, CAPTCHA đang được xử lý tự động. Vui lòng đợi trong giây lát!</p>
</div>
  `;
	document.body.appendChild(overlay);
}

function hideCaptchaOverlay() {
	const overlay = document.getElementById("captcha-overlay");
	if (overlay) {
		overlay.remove();
	}
}

chrome.runtime.onMessage.addListener((request, sender, response) => {
	const { action, ...payload } = request;
	// console.log("request", request);
	if (action === "AUTO_SUBMIT_EVALUATION_AND_PASS_CAPTCHA") {
		const promise = new Promise(async (resolve, reject) => {
			selectAll(payload.ratingSelect, payload.skipComments);
			scrollToCaptcha().then((result) => {
				if (result.success) {
					showCaptchaOverlay();
					const captchaBase64 = captchaImageToBase64();
					chrome.runtime.sendMessage(
						{
							action: "SOLVE_CAPTCHA",
							captchaImage: captchaBase64,
						},
						(response) => {
							if (response.success) {
								const captchaImg =
									document.querySelector('img[alt="Captcha"]');
								const captchaContainer = captchaImg
									? captchaImg.closest("td") ||
										captchaImg.closest("div") ||
										captchaImg.parentElement
									: null;
								const input = captchaContainer
									? captchaContainer.querySelector('input[type="text"]') ||
										captchaContainer.parentElement?.querySelector(
											'input[type="text"]',
										)
									: document.querySelector('input[type="text"]');
								if (input) {
									input.value = response.data.captcha;
									const submitButton = document.querySelector(
										'input[type="button"]',
									);
									if (submitButton) {
										resolve({
											success: true,
											message: "Captcha solved and evaluation submitted",
										});
										submitButton.click();
									} else {
										reject({
											success: false,
											message: "Submit button not found",
										});
									}
								} else {
									reject({
										success: false,
										message: "Captcha input not found",
									});
								}
							} else {
								reject({
									success: false,
									message: "Error occurred while solving captcha",
								});
							}
							hideCaptchaOverlay();
						},
					);
				} else {
					reject({ success: false, message: "Captcha not found" });
				}
			});
		});

		promise
			.then((msg) => {
				response(msg);
			})
			.catch((error) => {
				response(error);
			});
	}

	if (action === "AUTO_SUBMIT_EVALUATION") {
		selectAll(payload.ratingSelect, payload.skipComments);
		if (payload.scrollToConfirmation) {
			window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
		}
		response({ success: true, message: "Evaluation submitted" });
	}
	return true;
});
