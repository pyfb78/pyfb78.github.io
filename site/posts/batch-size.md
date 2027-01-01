---
title: How large is a large batch?
date: 2026-12-10
tags: [Optimization, Scaling laws]
blurb: &summary In my 18.S995 final project, a batch of 10 went from being large to being small in the first 512,000 tokens of training. What does this have to do with how we should scale the learning rate for RMSProp?
description: *summary
---

*Pavan Yeddanapudi · MIT 18.S995 final project, Fall 2026*

## tl;dr

If I quadruple my batch size, should I double my learning rate or quadruple it? For scalar RMSProp, my answer depends on how much of the squared gradient comes from noise. When noise dominates, I'd double the learning rate. When the signal dominates, I'd quadruple it. I derived a rule that interpolates between the two and tested it on Gaussian regression, handwritten digits and TinyStories. On TinyStories, my rule matched the smaller batch's loss curves more closely than square root scaling did, even though it did a worse job of matching the effective step per example.

## Introduction and Motivation

If I were to tell you that I trained a language model with a batch size of 10, would you consider this to be a large batch size? I would imagine that most people, myself included, would say no. However, in one of the experiments I ran for my 18.S995 final project, I would argue that 10 was a fairly large batch size when I started training the model, and a small one by the time I had trained it on 512,000 tokens. I hadn't changed the model architecture, the dataset, or even what I considered to be a single training example. So what exactly changed?

The question I was originally interested in was a little different. Suppose I spend a good amount of time tuning the hyperparameters of a model, and now I have access to more GPUs and would like to increase my batch size. How should I change my learning rate so that after seeing the same amount of data, my model has learned roughly the same thing?

Say I increase my batch size by a factor of 4. I now get to update my model only once for every 4 updates I made before, so it seems fairly reasonable to me that I should just multiply my learning rate by 4. However, the square root scaling rule for RMSProp and Adam proposed by Malladi et al. [[1]](https://arxiv.org/abs/2205.10287) suggests that I multiply my learning rate by 2. Where did the other factor of 2 go?

## Related Works

### Why should there be a critical batch size at all?

Suppose I give you 100 examples and ask you to perform a single gradient update. You also have the option of seeing another 100 examples before making the update. Would you take them?

Well, if the first 100 examples all give you wildly different directions in which to move, you probably would. However, if I were to split the first 100 examples into two groups of 50 and both groups gave you almost the exact same gradient, what do you really gain from seeing another 100? Personally, I'd much rather make the update and see what the next 100 examples have to say about my model *after* I've changed it.

To me, this is the most interesting part of *An Empirical Model of Large-Batch Training* by McCandlish et al. [[2]](https://arxiv.org/pdf/1812.06162). Take a look at [Figure 6](https://arxiv.org/pdf/1812.06162#page=11). They train a classifier on images of house numbers and plot the same runs twice. On the left, they show how the classifier improves with the number of updates, and on the right, with the number of examples. For small batches, the curves roughly coincide on the right. For large batches, they roughly coincide on the left.

Think about what this means. In the first case, by doubling my batch size, I can get to the same loss in roughly half as many updates while using about the same amount of data. In the second case, I'm now processing twice as much data to get to the same loss in roughly the same number of updates. All of a sudden, having access to twice as many GPUs seems a lot less useful.

They call the batch size around which we transition between these two regimes the **critical batch size**. In their house number experiment this was around 64 early on and grew as training progressed. Thus, even if I tell you exactly which model I'm training and on what data, you still need to know how far I want to train it.

### What does the loss landscape have to do with this?

One thing that bothered me about the example I gave above is that I never specified *how* the two groups of 50 disagreed. Suppose I'm at the bottom of a very narrow valley, trying to make my way down the length of it. If I make a small error in how far I go along the valley, my loss might barely change. If I make an equally small error going up one of the walls, my loss could increase quite a bit. As such, I'd be willing to spend a lot more compute averaging out the second kind of error.

This is precisely where the curvature of the loss landscape comes into play. Let $g$ be the population gradient, $C$ the covariance of the individual example gradients, and $H$ the Hessian of the loss. In their [local quadratic model of an SGD step](https://arxiv.org/pdf/1812.06162#page=6), McCandlish et al. arrive at the noise scale

$$
B_{\mathrm{noise}} = \frac{\operatorname{tr}(HC)}{g^\top H g}.
$$

In a direction with 100 times the curvature, the same amount of gradient variance contributes 100 times as much to the numerator. Now, computing this for a large neural network is a bit of a pain. What's surprising to me is how far they got by simply dropping the curvature weighting and computing

$$
B_{\mathrm{simple}} = \frac{\operatorname{tr} C}{\|g\|^2}.
$$

Across very different tasks, [this simpler quantity generally predicted the order of magnitude of the critical batch size](https://arxiv.org/pdf/1812.06162#page=10). There's an important distinction here. They fit the critical batch size by training to a given level of performance at different batch sizes. You can estimate the noise scale at a single point in a single run.

I found this particularly interesting because in trying to answer my original question about RMSProp, I ended up with essentially the same ratio for a very different reason.

## Experiments

I wanted to see how closely I could reproduce a small batch's loss curve with fewer updates. To do that, I first needed a rule for how to change the learning rate.

### Where did the factor of 2 go?

For simplicity, I used **scalar RMSProp**. I keep a single exponential moving average $v$ of the squared length of my minibatch gradient $g_B$ and use it to normalize the update for every parameter. Ignoring a small numerical stabilizer, the update is

$$
\begin{aligned}
v_t &= \beta v_{t-1} + (1-\beta)\|g_B\|^2, \\
w_{t+1} &= w_t - \frac{\eta}{\sqrt{v_t}}g_B.
\end{aligned}
$$

If I average the gradients of 4 independent examples, in expectation I get the same gradient as I would have gotten had I used a single example. However, RMSProp cares about the *square* of the length of this average. If two examples give me equal and opposite gradients, each gradient by itself has a nonzero length, whereas their average has length zero. In general, at a fixed set of weights,

$$
\mathbb E\|g_B\|^2
= \underbrace{\|g\|^2}_{\text{signal}}
+ \underbrace{\frac{\operatorname{tr} C}{B}}_{\text{noise}}.
$$

Now suppose almost all of this quantity comes from noise. When I quadruple my batch size, the quantity I'm averaging becomes about a fourth as large. Once the moving average catches up, I'm dividing my gradient by a number half as large as before. **RMSProp has already doubled my effective step size for me.** I only need to double the learning rate to get the remaining factor of 2.

On the other hand, if most of the contribution comes from the signal, changing the batch size barely affects the denominator. In this case I have to multiply the learning rate by 4 myself. The two contributions are equal precisely when $B = B_{\mathrm{simple}}$.

### What if the weights are oscillating?

Thus far, I've conveniently assumed that my weights stay fixed while I reason about how they change. In reality, the weights can oscillate quite a bit. If I keep jumping from one side of the valley to the other, my average position could be right in the middle. The gradient across the valley at this average position could be zero, even though at every single step I have a fairly large gradient across the valley. RMSProp remembers all of these gradients through their squared lengths.

With this in mind, I used the idea of a central flow from Cohen et al. [[3]](https://arxiv.org/abs/2410.24206) to model how the average position of the weights evolves. Let $\langle\cdot\rangle$ denote a local average over time. The crossover batch size I get for scalar RMSProp is

$$
B_* = \frac{\langle \operatorname{tr} C(w_t)\rangle}
{\langle \|\nabla L(w_t)\|^2\rangle}.
$$

Notice that I'm squaring the gradient *before* averaging over time. Additionally, two examples that agree on the gradient at the center of the valley could have very different curvatures and thus disagree once I move away from the center. As such, oscillations can affect both the numerator and the denominator.

When the weights barely fluctuate, this reduces to the simple noise scale. For my purposes, $B_*$ tells me when sampling noise and signal contribute equally to RMSProp's moving average. I'd still have to run a batch size sweep to see where the actual returns from parallelism start to diminish.

Going from a reference batch size $B_0$ to $B$, I get the following learning rate and moving average coefficient, where $\kappa = B/B_0$.

$$
\eta_B = \eta_0\sqrt{\frac{B(B+B_*)}{B_0(B_0+B_*)}}
$$

$$
\beta_B = \frac{\beta_0}{\beta_0+\kappa(1-\beta_0)}
$$

Why bother changing $\beta$? Suppose my optimizer remembers roughly the last 100 updates. At a batch size of 8, this amounts to 800 examples. At a batch size of 512, this amounts to 51,200 examples. In the language model experiment below, I only train on 50,000 sequences to begin with!

The derivation in the appendix also rescales the initial moving average. Under the assumptions there, the smooth trajectories agree even while the moving averages are catching up. This is a fairly strong statement about a continuous model, so I was curious how much of it would actually hold up when I trained something.

### How close do the runs actually get?

I started with Gaussian linear regression in 63 dimensions. Why 63? For this particular problem the crossover is exactly one more than the dimension, so I get a nice batch size of 64. Additionally, this ratio stays constant throughout training, which makes my life a lot easier.

We can now answer the question I asked at the beginning. Going from a batch size of 8 to 32, I should multiply my learning rate by about 2.31. Going from 128 to 512, I should multiply it by about 3.46. In both cases I quadrupled the batch size, yet the first answer is much closer to square root scaling and the second to linear scaling.

[![Average population loss in Gaussian regression. The four curves for batches of 8, 32, 128 and 512 overlap almost perfectly.](/media/batch-size/gaussian_loss.png)](/media/batch-size/gaussian_loss.png)

There are actually four curves here. Going from a batch of 8 to a batch of 512, I went from making 16,384 updates to making only 256. Yet if I were to just give you the average loss curves over 80 runs, I doubt you'd be able to tell me which was which.

To quantify this, I took the root mean square difference between each curve and the batch of 8 curve at equal numbers of examples, and divided by the total drop in the reference loss. The largest discrepancy was **0.019%**. In a separate experiment going from a batch of 10 to 50, I got 0.012% with my rule, 7.062% with the square root prescription and 19.047% with linear scaling.

I then trained a small neural network with 910 parameters to classify handwritten digits. I estimated $B_*$ to be about 28 at initialization and used this value for the entirety of training.

[![Mean training loss over 18 runs on Digits. The curves gradually separate, with the largest batch finishing at the lowest training loss.](/media/batch-size/digits_loss.png)](/media/batch-size/digits_loss.png)

Here I think it's worth going back to what I meant by having two models learn the same thing. At a batch size of 512, the discrepancy in the loss was 3.16%. When I did the analogous calculation for the weights themselves, I got **11.14%**. Had I only looked at the loss, I would've been a lot more confident in my theory than I should've been.

I also tried applying the same rule to the usual version of RMSProp, where each parameter has its own moving average. On a shorter Digits run, the loss discrepancy at 512 reached 9.02%. In hindsight, there's no particular reason why two weights in completely different layers should have the same ratio of noise to signal, so asking a single learning rate to compensate for both is a pretty strong assumption.

### So is 10 a large batch size?

For my last experiment, I trained a GPT-2 style model with 124 million parameters on TinyStories [[4]](https://arxiv.org/abs/2305.07759). A single example here is a sequence of 256 tokens. I first trained with a batch size of 1, estimating the simple noise scale on 128 sequences every 1,000 training sequences. I then used these estimates from the reference run to set the learning rates for batches of 5, 10, 20 and 25 at the corresponding points in training.

[![The estimated crossover rises sharply early in training and then fluctuates. The other panels show the two gradient moments, learning rates and effective step ratios.](/media/batch-size/llm_diagnostics.png)](/media/batch-size/llm_diagnostics.png)

Look at the top right plot. In the first 512,000 tokens, the variance of the individual gradients actually *decreased*, from about 603 to 170. Had you just told me this, I would've assumed I could get away with using a smaller batch size. However, the squared length of the mean gradient went from about 448 all the way down to 13.

Thus, the estimated crossover went from 1.35 to 12.94. For a batch of 10, noise would account for about **12%** of the expected squared gradient at initialization and **56%** after 512,000 tokens. This is what I meant when I said that 10 went from being a large batch size to a small one. The individual examples agreed more in absolute terms, but the direction they collectively agreed on had gotten much smaller.

[![Training and validation loss over 12.8 million tokens. The adaptive runs on the left stay closer to the dashed reference than the square root runs on the right.](/media/batch-size/llm_loss.png)](/media/batch-size/llm_loss.png)

On the left I used my rule, and on the right I used the square root rule derived using stochastic differential equations (SDEs). The dashed curve is the same batch of 1 run in both columns. Over 12.8 million training tokens, my rule came closer to the reference training and validation losses at all four batch sizes. At a batch size of 25, the training loss discrepancy went from 5.28% to 1.23%.

## Discussion

On Digits, the loss curves looked a lot more similar than the weights did. On TinyStories, I ran into an even stranger version of this problem. Look back at the bottom right plot of the [diagnostics figure](/media/batch-size/llm_diagnostics.png). I plotted the effective step per example, $\eta/(B\sqrt{v+\varepsilon})$, divided by that of the reference run. If everything worked out exactly as I'd hoped, I'd get a horizontal line at 1. At a batch size of 25, the RMS deviation from 1 was **46% with my rule and 18% with the square root rule**. The instantaneous version of the quantity I had set out to match was actually further off!

Part of the issue is that I changed the learning rate as soon as I got a new estimate of $B_*$, whereas the moving average still remembered what had happened beforehand. I also only ran each configuration once, changed several optimizer settings together, and used extra computation to get the estimates from the reference run. As such, I can't say how much of the improvement came from updating $B_*$ or whether I saved any compute.

## Conclusion

So how large is a large batch? For scalar RMSProp, I'd compare the batch size to the point where noise and signal contribute equally to the optimizer's moving average. In my TinyStories run, my estimate of that point went from about 1 sequence to 13 in the first 512,000 tokens. That's how a batch of 10 went from large to small.

To me, the most interesting question to come out of this project is what exactly we want to preserve when we change the batch size. If all I want to do is transfer a training recipe to a larger machine, I'd be fairly happy with the TinyStories loss curves. However, if I want to claim that I understand how the optimizer moves through the loss landscape, I now have to explain how I got such similar loss curves while getting the step sizes so wrong. I'd like to see what happens if I give my estimate of the noise scale the same memory as the optimizer itself.

## References

[1] S. Malladi, K. Lyu, A. Panigrahi, and S. Arora, “[On the SDEs and Scaling Rules for Adaptive Gradient Algorithms](https://arxiv.org/abs/2205.10287),” arXiv:2205.10287, 2022.

[2] S. McCandlish, J. Kaplan, D. Amodei, and OpenAI Dota Team, “[An Empirical Model of Large-Batch Training](https://arxiv.org/abs/1812.06162),” arXiv:1812.06162, 2018.

[3] J. M. Cohen, A. Damian, A. Talwalkar, J. Z. Kolter, and J. D. Lee, “[Understanding Optimization in Deep Learning with Central Flows](https://arxiv.org/abs/2410.24206),” arXiv:2410.24206, 2024.

[4] R. Eldan and Y. Li, “[TinyStories: How Small Can Language Models Be and Still Speak Coherent English?](https://arxiv.org/abs/2305.07759)” arXiv:2305.07759, 2023.

## Appendix

**All proofs in this appendix are AI-generated.**

### Why does the noise term scale as one over the batch size?

At fixed weights, write each sampled gradient as $g+\xi_i$, where the $\xi_i$ are independent with mean zero and covariance $C$. The average noise $\bar\xi$ has covariance $C/B$ since the cross terms vanish. Expanding the square and taking expectations gives

$$
\begin{aligned}
\mathbb E\|g+\bar\xi\|^2
&= \|g\|^2 + \mathbb E\|\bar\xi\|^2 \\
&= \|g\|^2 + \operatorname{tr}(C)/B.
\end{aligned}
$$

This assumes fresh independent draws. Sampling without replacement changes the variance.

### Why does the scaling rule preserve the central flow?

Write $W$ and $V$ for the locally averaged weights and scalar accumulator. Let $F$, $A$ and $D$ be the local time averages of the gradient, its squared norm and the trace of the per-example gradient covariance, respectively. The input to the averaged accumulator is $Q_B=A+D/B$.

The discrete moving average can be rearranged as

$$
v_t-v_{t-1}=\frac{1-\beta}{\beta}(\|g_B\|^2-v_t).
$$

I use the current value $v_t$ here, which explains the extra $\beta$ in the denominator. Average over a short window, approximate the normalizing factor as constant within it, and replace the differences by derivatives. With $n$ counting examples, each update advances $n$ by $B$. This gives the model

$$
\begin{aligned}
\frac{dW}{dn}&=-\frac{\eta_B}{B\sqrt V}F,\\
\frac{dV}{dn}&=\lambda_B(Q_B-V),\\
\lambda_B&=\frac{1-\beta_B}{B\beta_B}.
\end{aligned}
$$

Assume $F,A,D$ are common functions of $(W,n)$ for both runs, continuous in $n$ and locally Lipschitz in $W$. Along the reference path assume $A>0$ and $B_*=D/A$ is constant. Then the ratio

$$
q=\frac{Q_B}{Q_{B_0}}=\frac{1+B_*/B}{1+B_*/B_0}
$$

is constant too. Start both flows at the same weights and set $V_B(0)=qV_0(0)$, with $V_0(0)>0$. Solving $\lambda_B=\lambda_{B_0}$ gives the stated formula for $\beta_B$. Along the reference path,

$$
\frac{d(qV_0)}{dn}=\lambda_B(Q_B-qV_0).
$$

Setting $\eta_B=\kappa\sqrt q\,\eta_0$ also gives

$$
\frac{\eta_B}{B\sqrt{qV_0}}=\frac{\eta_0}{B_0\sqrt{V_0}}.
$$

Thus $(W_0,qV_0)$ solves both equations for the larger batch with the specified initial conditions. Uniqueness gives the claim wherever the reference solution exists with positive accumulator. Substituting the formula for $q$ gives the learning rate in the post. This proves an identity for the averaged equations. The steps used to get those equations from discrete RMSProp are approximations.

If $q$ varies smoothly, differentiating $qV_0$ produces an extra $q'V_0$ term. For a sudden change in $q$, the desired accumulator jumps while the actual one retains its history. This is why plugging a new estimate into the learning rate alone doesn't establish the same result.

### Why 64 for Gaussian regression?

Let $x$ be a standard Gaussian vector in $d$ dimensions and take the loss on one example to be $(x^\top w)^2/2$. Its gradient is $x(x^\top w)$, with mean $w$. By rotational symmetry we can take $w$ along the first axis. Since a standard normal has fourth moment 3 and the coordinates are independent,

$$
\begin{aligned}
\mathbb E\|x(x^\top w)\|^2
&=\|w\|^2\mathbb E[x_1^2\|x\|^2]\\
&=\|w\|^2(3+d-1).
\end{aligned}
$$

Subtracting $\|w\|^2$ gives $\operatorname{tr} C=(d+1)\|w\|^2$. This equality survives averaging over time. Hence $B_*=d+1=64$ whenever the averaged signal is positive.

### Can the fluctuations still change?

Consider just one direction of a quadratic loss with curvature $h>0$. Freeze the effective step $\alpha=\eta/\sqrt V$ and let the gradient noise $\xi_t$ be independent of the current position, with mean zero and variance $\sigma^2/B$. The displacement from the minimum satisfies

$$
u_{t+1}=(1-\alpha h)u_t-\alpha\xi_t.
$$

For $0<\alpha h<2$, the stationary variance $S$ satisfies $S=(1-\alpha h)^2 S+\alpha^2\sigma^2/B$. Solving gives

$$
S=\frac{(\alpha/B)\sigma^2}{h(2-\alpha h)}.
$$

The proposed scaling keeps $\alpha/B$ fixed but increases $\alpha$ with $B$. For nonzero noise the variance therefore grows as the step approaches the stability boundary. Even in this simple example, matching the average motion per example leaves room for very different fluctuations.
