// PlaySpin Golf ball physics: a direct port of the web game's client/game/00-physics.js (units: yards, seconds; x right,
// y toward the green, z up). Keep the two in step: tests/swing-physics.mjs documents the expected carries
// (DR 250, 3W 225, 5I 190, 7I 160, 9I 132, PW 110, SW 85 yd for a pure full swing).
#pragma once

#include "CoreMinimal.h"

namespace PSG
{
	constexpr double G = 10.72, KD = 0.00437, CD = 0.25, CLK = 1.6, CLMAX = 0.27, RB = 0.0233, K = 0.10472;
	constexpr double KM = KD * CLK * RB / CD;
	constexpr double YardCm = 91.44;

	enum class ESurf : uint8 { Rough = 0, Fairway, Tee, Fringe, Green, Sand, Water, Out, DeepRough };

	// Conditions for the current hole. Wind in yd/s in the yard frame (x right, y toward the green);
	// Air = air density relative to sea level at 15 C (drag and lift both scale with it); Firm = ground firmness
	// (1 normal, >1 firmer: more bounce and roll, <1 softer).
	inline FVector2D GWind = FVector2D::ZeroVector;
	inline double GAir = 1.0, GFirm = 1.0;
	// air density from temperature (C) and altitude (m), relative to 1.225 kg/m^3
	inline double AirDensity(double TempC, double AltM)
	{
		const double P = 101325.0 * FMath::Pow(1 - 2.25577e-5 * AltM, 5.25588), T = TempC + 273.15;
		return P / (287.05 * T) / 1.225;
	}

	struct FSurfProps { double E, T, Grip, Roll; };
	inline FSurfProps SurfPropsBase(ESurf S);
	inline FSurfProps SurfProps(ESurf S)
	{
		FSurfProps P = SurfPropsBase(S);
		P.E *= FMath::Clamp(0.6 + 0.4 * GFirm, 0.5, 1.4); P.Roll /= FMath::Clamp(GFirm, 0.6, 1.6);
		return P;
	}
	inline FSurfProps SurfPropsBase(ESurf S)
	{
		switch (S)
		{
		case ESurf::Green:   return { 0.30, 0.60, 0.0011, 0.85 };
		case ESurf::Fringe:  return { 0.36, 0.58, 0.0007, 2.0 };
		case ESurf::Fairway:
		case ESurf::Tee:     return { 0.38, 0.58, 0.0006, 2.6 };
		case ESurf::Sand:    return { 0.0, 0.05, 0.0, 16.0 };
		case ESurf::DeepRough: return { 0.08, 0.25, 0.0001, 10.0 };
		default:             return { 0.14, 0.36, 0.0002, 6.5 };
		}
	}
	struct FLie { double Pow, Err, Spin; const TCHAR* Name; };
	inline FLie LieFor(ESurf S)
	{
		switch (S)
		{
		case ESurf::Rough: return { 0.86, 1.4, 0.55, TEXT("Rough") };
		case ESurf::DeepRough: return { 0.68, 1.8, 0.35, TEXT("Deep rough") };
		case ESurf::Sand:  return { 0.72, 1.5, 0.6, TEXT("Bunker") };
		case ESurf::Tee:   return { 1, 1, 1, TEXT("Tee box") };
		case ESurf::Green: return { 1, 1, 1, TEXT("Green") };
		case ESurf::Fringe: return { 1, 1, 1, TEXT("Fringe") };
		default:           return { 1, 1, 1, TEXT("Fairway") };
		}
	}

	// Carry = full-swing carry in still air at sea level (yards); V is fitted so the physics reproduces it.
	struct FClub { const TCHAR* Id; const TCHAR* Name; double V, Loft, Spin; bool bPutter; double Carry; };
	inline const TArray<FClub>& Clubs()
	{
		static const TArray<FClub> C = {
			{ TEXT("DR"), TEXT("Driver"), 76.8, 11, 2600, false, 250 }, { TEXT("3W"), TEXT("3 Wood"), 66.2, 14, 3400, false, 225 },
			{ TEXT("4H"), TEXT("4 Hybrid"), 60.65, 16, 4300, false, 205 }, { TEXT("5I"), TEXT("5 Iron"), 57.1, 17, 5000, false, 190 },
			{ TEXT("6I"), TEXT("6 Iron"), 53.49, 19, 5700, false, 175 }, { TEXT("7I"), TEXT("7 Iron"), 50.0, 21, 6500, false, 160 },
			{ TEXT("8I"), TEXT("8 Iron"), 46.66, 24, 7300, false, 146 }, { TEXT("9I"), TEXT("9 Iron"), 43.4, 27, 8000, false, 132 },
			{ TEXT("PW"), TEXT("P Wedge"), 38.6, 33, 9000, false, 110 }, { TEXT("GW"), TEXT("Gap Wedge"), 36.08, 37, 9400, false, 98 },
			{ TEXT("SW"), TEXT("S Wedge"), 33.6, 42, 9800, false, 85 }, { TEXT("LW"), TEXT("Lob Wedge"), 30.84, 48, 10000, false, 70 },
			{ TEXT("PT"), TEXT("Putter"), 10.5, 0, 0, true, 0 } };
		return C;
	}
	inline int32 ClubIndex(const TCHAR* Id)
	{
		const TArray<FClub>& C = Clubs();
		for (int32 i = 0; i < C.Num(); i++) if (FCString::Strcmp(C[i].Id, Id) == 0) return i;
		return 0;
	}

	struct FBall
	{
		FVector P = FVector::ZeroVector;   // position, yards (z absolute)
		FVector V = FVector::ZeroVector;   // velocity, yd/s
		FVector W = FVector::ZeroVector;   // spin vector (rad/s scaled as in the web game)
		bool bRoll = false;
		int32 Bounces = 0;
		double Creep = 0;
	};

	// What the launch monitor shows for a shot.
	struct FImpact
	{
		double ClubSpeed = 0, Smash = 0, Face = 0, Path = 0, FaceToPath = 0, Attack = 0, DynLoft = 0, SpinAxis = 0, Start = 0;
		double OffH = 0, OffV = 0, BallSpeed = 0, Launch = 0, Spin = 0;
		bool bPutt = false;
	};

	struct FSwing
	{
		double Power = 1;    // 0..1
		double FaceErr = 0;  // -1..1, + = open
		double Tempo = 1;    // 0..1 quality
		double Path = 0;     // degrees, + = in-to-out
		double OffH = 0;     // strike point, + = toe
		double Shape = 0;    // -1.3..1.3 intended curve, + = fade
		double Back = 0;     // -1..1 spin intent
		double SlopeAlong = 0, SlopeTilt = 0; // lie slope, degrees: + uphill / + ball above feet
	};

	inline void AirStep(FBall& B, double Dt, const FVector2D& Wind)
	{
		const double Wf = 0.5 + 0.5 * FMath::Clamp(B.P.Z / 20.0, 0.0, 1.0);
		const FVector R(B.V.X - Wind.X * Wf, B.V.Y - Wind.Y * Wf, B.V.Z);
		const double Sp = R.Size() + 1e-9, Rho = GAir;
		FVector A = -KD * Rho * Sp * R; A.Z -= G;
		FVector M = FVector::CrossProduct(B.W, R) * KM * Rho;
		const double Cap = KD * Rho / CD * CLMAX * Sp * Sp, Mag = M.Size();
		if (Mag > Cap) M *= Cap / Mag;
		A += M;
		B.V += A * Dt; B.P += B.V * Dt;
		B.W *= FMath::Exp(-0.035 * Dt);
	}

	// Ground contact on surface S with ground normal N (yard frame). Returns true if the ball bounces, false if it now rolls.
	inline bool Bounce(FBall& B, ESurf S, const FVector& N)
	{
		const FSurfProps P = SurfProps(S);
		const double VDot = FVector::DotProduct(B.V, N), Vn = FMath::Max(0.0, -VDot);
		FVector T = B.V - VDot * N;
		if (S == ESurf::Sand) { B.V = FVector(T.X * 0.06, T.Y * 0.06, 0); B.bRoll = true; return false; }
		const double Vh = T.Size();
		if (Vh > 0.01)
		{
			const double Hl = FMath::Max(1e-6, FVector2D(T.X, T.Y).Size()), Fx = T.X / Hl, Fy = T.Y / Hl, Rx = Fy, Ry = -Fx;
			const double Back = (B.W.X * Rx + B.W.Y * Ry) / K, Side = -B.W.Z / K;
			const double Nv = FMath::Min(1.0, Vn / 18.0);
			const double U = Vh * P.T - Back * P.Grip * (0.45 + 0.55 * Nv);
			const double Sk = Side * P.Grip * 0.35 * Nv, Sc = U / Vh;
			T = FVector(T.X * Sc + Rx * Sk, T.Y * Sc + Ry * Sk, T.Z * Sc);
		}
		B.W *= 0.4; B.Bounces++;
		const double Nvz = Vn * P.E;
		if (Nvz < 1.3) { B.V = FVector(T.X, T.Y, 0); B.bRoll = true; return false; }
		B.V = T + N * Nvz; return true;
	}

	enum class ERoll : uint8 { Rolling, Rest, Holed, Water };
	// One rolling step; Slope = downhill acceleration (yd/s^2) from the ground normal.
	inline ERoll RollStep(FBall& B, double Dt, ESurf S, const FVector2D& Slope, const FVector2D& Pin)
	{
		if (S == ESurf::Water) return ERoll::Water;
		const double Sp0 = FVector2D(B.V.X, B.V.Y).Size();
		if (S == ESurf::Green && FVector2D::Distance(FVector2D(B.P.X, B.P.Y), Pin) < 0.5 && Sp0 < 6.5)
		{ B.P.X = Pin.X; B.P.Y = Pin.Y; B.V = FVector::ZeroVector; return ERoll::Holed; }
		if (S != ESurf::Sand) { B.V.X += Slope.X * Dt; B.V.Y += Slope.Y * Dt; }
		const FSurfProps P = SurfProps(S);
		const double Sp = FVector2D(B.V.X, B.V.Y).Size(), Ns = Sp - P.Roll * Dt;
		if (Ns <= 0)
		{
			const double Sa = Slope.Size();
			if (Sa > P.Roll * 1.15 && S != ESurf::Sand && B.Creep < 6)
			{ B.V.X = Slope.X / Sa * 0.15; B.V.Y = Slope.Y / Sa * 0.15; B.P.X += B.V.X * Dt; B.P.Y += B.V.Y * Dt; B.Creep += Dt; return ERoll::Rolling; }
			B.V = FVector::ZeroVector; return ERoll::Rest;
		}
		const double F = Ns / Sp; B.V.X *= F; B.V.Y *= F; B.V.Z = 0;
		B.P.X += B.V.X * Dt; B.P.Y += B.V.Y * Dt;
		return ERoll::Rolling;
	}

	// The impact model (web: makeBall). AimDeg: 0 = +y, positive = right. Fills Out with launch-monitor numbers.
	inline FBall Launch(const FClub& Club, ESurf LieSurf, const FSwing& Sw, double AimDeg, const FVector& Pos, FImpact& Out)
	{
		const double Rad = PI / 180.0;
		const FLie L = LieFor(LieSurf);
		const double Tq = FMath::Clamp(Sw.Tempo, 0.0, 1.0);
		const double OffH = FMath::Clamp(Sw.OffH, -1.2, 1.2);
		double OffV = FMath::Clamp(-(1 - Tq) * 0.9, -1.2, 1.2);
		FBall B; B.P = Pos; Out = FImpact();
		if (Club.bPutter)
		{
			const double Face = Sw.FaceErr * 5 * L.Err, Ang = AimDeg + Face * 0.9 + Sw.Path * 0.1;
			const double Loss = 0.11 * OffH * OffH, Sp = Club.V * FMath::Max(0.03, Sw.Power) * (1 - Loss);
			B.V = FVector(FMath::Sin(Ang * Rad) * Sp, FMath::Cos(Ang * Rad) * Sp, 0); B.bRoll = true;
			Out.bPutt = true; Out.Face = Face; Out.OffH = OffH; Out.BallSpeed = Sp; return B;
		}
		const double L0 = Club.Loft;
		const double Smash0 = 1.5 - 0.0065 * (L0 - 10), Aoa0 = L0 < 12 ? 1.5 : -FMath::Min(5.0, 1 + (L0 - 12) * 0.28);
		const double Sf = L0 < 12 ? 0.85 : (L0 < 16 ? 0.8 : 0.75), Gear = L0 < 16 ? 1 : 0.15;
		const double Eff = FMath::Max(0.03, Sw.Power * L.Pow);
		const double Cs = Club.V / Smash0 * FMath::Sqrt(Eff) * (0.92 + 0.08 * Tq);
		const double FtpI = 6 * Sw.Shape;
		const double Face0 = Sw.FaceErr * 9 * L.Err + 0.25 * FtpI;
		const double Path = -0.75 * FtpI + Sw.Path;
		const double Bk = Sw.Back;
		const double Aoa = Aoa0 - 2.5 * Bk;
		const double Dl = L0 - 1.0 * Bk + 1.5 * OffV + 0.35 * FMath::Max(0.0, Face0) - 0.25 * FMath::Max(0.0, -Face0);
		// sloping lie
		const double SlopeLaunch = 0.7 * Sw.SlopeAlong, SlopeDl = 0.5 * Sw.SlopeAlong;
		const double SlopeFace = -FMath::Atan(FMath::Tan((L0 + SlopeDl) * Rad) * FMath::Sin(Sw.SlopeTilt * Rad)) / Rad;
		OffV = FMath::Max(-1.2, OffV - 0.045 * FMath::Max(0.0, FMath::Abs(Sw.SlopeAlong) - 4) - 0.035 * FMath::Max(0.0, -Sw.SlopeTilt - 4));
		const double Sl = FMath::Max(2.0, Dl + SlopeDl - Aoa), Sl0 = L0 - Aoa0;
		const double Smash = Smash0 * (1 - 0.09 * OffH * OffH - (OffV < 0 ? 0.13 : 0.04) * OffV * OffV) * (1 - 0.006 * FMath::Max(0.0, Sl - Sl0));
		const double Speed = Cs * Smash;
		const double LaunchDeg = L0 + 0.85 * (Dl - L0) + 0.15 * (Aoa - Aoa0) + (OffV < 0 ? 2.5 * OffV : 0) + SlopeLaunch;
		double Spin = Club.Spin * (0.45 + 0.55 * FMath::Min(1.0, Sw.Power)) * L.Spin * (Sl / Sl0) * (Bk >= 0 ? 1 + 0.4 * Bk : 1 + 0.6 * Bk);
		Spin *= OffV < 0 ? (Gear > 0.5 ? 1 - 0.15 * OffV : 1 + 0.25 * OffV) : 1 - 0.1 * OffV;
		Spin = FMath::Max(300.0, Spin);
		const double Face = Face0 + SlopeFace, Ftp = Face - Path;
		const double Tilt = FMath::Clamp(FMath::Atan2(Ftp, Sl) / Rad * 1.1 - OffH * 8 * Gear, -45.0, 45.0);
		const double Start = Sf * Face + (1 - Sf) * Path;
		const double Ang = AimDeg + Start, Hx = FMath::Sin(Ang * Rad), Hy = FMath::Cos(Ang * Rad);
		const double Lo = FMath::Max(1.0, LaunchDeg) * Rad;
		B.V = FVector(Hx * Speed * FMath::Cos(Lo), Hy * Speed * FMath::Cos(Lo), Speed * FMath::Sin(Lo));
		B.P.Z += 0.01;
		const double Bs = Spin * FMath::Cos(Tilt * Rad), Ss = Spin * FMath::Sin(Tilt * Rad);
		B.W = FVector(Bs * K * Hy, Bs * K * -Hx, -Ss * K);
		Out.ClubSpeed = Cs; Out.Smash = Smash; Out.Face = Face; Out.Path = Path; Out.FaceToPath = Ftp; Out.Attack = Aoa;
		Out.DynLoft = Dl + SlopeDl; Out.SpinAxis = Tilt; Out.Start = Start; Out.OffH = OffH; Out.OffV = OffV;
		Out.BallSpeed = Speed; Out.Launch = LaunchDeg; Out.Spin = Spin;
		return B;
	}
}
