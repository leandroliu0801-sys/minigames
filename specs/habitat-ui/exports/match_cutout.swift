import Foundation
import Vision
import CoreImage
import CoreImage.CIFilterBuiltins
import AppKit
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: rembg in out"); exit(1) }
let inURL = URL(fileURLWithPath: args[1])
let outURL = URL(fileURLWithPath: args[2])
guard let src = CGImageSourceCreateWithURL(inURL as CFURL, nil),
      let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else { print("load fail"); exit(2) }
let ci = CIImage(cgImage: cg)
let handler = VNImageRequestHandler(cgImage: cg, options: [:])
let req = VNGenerateForegroundInstanceMaskRequest()
do { try handler.perform([req]) } catch { print("perform fail \(error)"); exit(3) }
guard let obs = req.results?.first else { print("no subject"); exit(4) }
guard let maskBuf = try? obs.generateScaledMaskForImage(forInstances: obs.allInstances, from: handler) else { print("mask fail"); exit(5) }
let maskCI = CIImage(cvPixelBuffer: maskBuf)
let clear = CIImage(color: .clear).cropped(to: ci.extent)
let filt = CIFilter.blendWithMask()
filt.inputImage = ci
filt.backgroundImage = clear
filt.maskImage = maskCI
let ctx = CIContext(options: [.workingColorSpace: NSNull()])
guard let out = filt.outputImage?.cropped(to: ci.extent) else { print("filter fail"); exit(6) }
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
guard let outCG = ctx.createCGImage(out, from: ci.extent, format: .RGBA8, colorSpace: cs) else { print("render fail"); exit(7) }
guard let dest = CGImageDestinationCreateWithURL(outURL as CFURL, UTType.png.identifier as CFString, 1, nil) else { print("dest fail"); exit(8) }
CGImageDestinationAddImage(dest, outCG, nil)
if !CGImageDestinationFinalize(dest) { print("write fail"); exit(9) }
print("OK \(Int(ci.extent.width))x\(Int(ci.extent.height))")
