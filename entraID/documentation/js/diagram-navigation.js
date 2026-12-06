const animationDuration = 800;
let diagram = null;
let overview = null;
const svgObject = document.getElementById("diagram");

svgObject.addEventListener("load", function () {

    const svgDocument = svgObject.contentDocument;
    
    diagram = svgDocument.documentElement;
    overview = diagram
        .getAttribute("viewBox")
        .split(/[\s,]+/)
        .map(Number); 

    const style = svgObject.contentDocument.createElementNS(
    "http://www.w3.org/2000/svg",
    "style"
    );
    style.textContent = `
      .vintage-highlight path,
      .vintage-highlight rect,
      .vintage-highlight line,
      .vintage-highlight polyline {
          stroke: #a66b2b !important;
          stroke-width: 2.5px !important;
      }
  `;
   diagram.appendChild(style);
    
    // We can now manipulate the SVG's viewBox.
});

const steps = [
    {
        name: "FirstRequest",
        viewBox: [200, 0, 500, 300],
        highlight: ["hlStep1Arrow", "hlStep1CodeBox"]
    },
    {
        name: "RedirectToLogin",
        viewBox: [200, 100, 700, 200],
        highlight: ["hlStep2Arrow", "hlStep2Text", "hlStep2CodeBox"]
    },
    {
        name: "LoginRedirectToEntra",
        viewBox: [200, 150, 500, 400],
        highlight: ["hlStep3Arrow", "hlStep3Cookies"]
    },
    {
        name: "RedirectToEntra",
        viewBox: [800, 200, 500, 300],
        highlight: []
    }
];
let currentStep = steps.length - 1;
function showStep(index) {
    const step = steps[index];
    animateViewBox(step.viewBox);
    highlightElements(step.highlight);
}
function showAll() {
      animateViewBox(overview);
      highlightElements([]);
}
const nextButton = document.getElementById("next-btn");
nextButton.addEventListener("click", function () {

    if (currentStep == steps.length - 1 ) {

        currentStep = 0;
    } else {
        currentStep+=1;
    }
  showStep(currentStep);
});
const prevButton = document.getElementById("previous-btn");
prevButton.addEventListener("click", function () {
  if (currentStep == 0 ) {
    currentStep = steps.length - 1;
  } else {
    currentStep-=1;
  }
  showStep(currentStep);
});
const showAllButton = document.getElementById("show-all-btn");
showAllButton.addEventListener("click", function () {
  showAll();
});


function easeInOut(t) {
    return t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) / 2;
}


function animateViewBox(targetViewBox) {
    let animationFrameId = null;
    // Cancel an animation that is already running.
    if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
    }

    // Read the current camera position.
    const startViewBox = diagram
        .getAttribute("viewBox")
        .trim()
        .split(/[\s,]+/)
        .map(Number);

    // Record when the animation begins.
    const startTime = performance.now();

    function animate(currentTime) {

        // Calculate how much time has elapsed.
        const elapsed = currentTime - startTime;

        // Calculate progress between 0 and 1.
        const progress = Math.min(
            elapsed / animationDuration,
            1
        );

        // Apply easing.
        const easedProgress = easeInOut(progress);

        // Calculate the intermediate camera position.
        const currentViewBox = startViewBox.map(
            (startValue, index) => {

                const targetValue = targetViewBox[index];

                return startValue +
                    (targetValue - startValue) * easedProgress;
            }
        );

        // Update the SVG camera.
        diagram.setAttribute(
            "viewBox",
            currentViewBox.join(" ")
        );

        // Continue until the animation finishes.
        if (progress < 1) {
            animationFrameId = requestAnimationFrame(animate);
        } else {
            animationFrameId = null;
        }
    }

    animationFrameId = requestAnimationFrame(animate);
}
// for svgs that dont fill page -> better to export it correctly
function zoomViewBox(viewBox, zoomFactor) {
    const [x, y, width, height] = viewBox;

    const newWidth = width / zoomFactor;
    const newHeight = height / zoomFactor;

    return [
        x + (width - newWidth) / 2,
        y + (height - newHeight) / 2,
        newWidth,
        newHeight
    ];
}
// Highlight relevant svg elements by id
function highlightElements(elementIds) {
    const svgDoc = diagram.ownerDocument;
    // Remove previous highlights
    svgDoc.querySelectorAll(".vintage-highlight")
        .forEach(el => el.classList.remove("vintage-highlight"));

    // Highlight selected elements
    for (const id of elementIds) {
        const element = svgDoc.querySelector(
            `[data-cell-id="${id}"]`
        );

        if (element) {
            element.classList.add("vintage-highlight");
        }
    }
}
