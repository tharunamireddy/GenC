const questions: [string,string,string,string,string,string,string[][]][] = [
    ['Sum of two numbers','Foundations','Easy','Read two integers and print their sum.','3 5','8',[['-2 7','5'],['0 0','0'],['100 200','300']]],
    ['Even or odd','Foundations','Easy','Read an integer. Print Even if it is even; otherwise print Odd.','8','Even',[['7','Odd'],['0','Even'],['-4','Even']]],
    ['Largest of three','Conditionals','Easy','Read three integers and print the largest.','4 12 9','12',[['-1 -5 -2','-1'],['3 3 3','3']]],
    ['Sum from 1 to n','Loops','Easy','Read a positive integer n. Print the sum of integers from 1 to n.','5','15',[['1','1'],['10','55'],['100','5050']]],
    ['Reverse a string','Strings','Easy','Read a line of text and print it in reverse.','hello','olleh',[['GenC','CneG'],['a','a']]],
    ['Count the vowels','Strings','Medium','Read a line and print the number of vowels (a, e, i, o, u), ignoring case.','Hello World','3',[['AEIOU','5'],['rhythm','0']]],
    ['Palindrome check','Strings','Medium','Read a lowercase word. Print Yes if it is a palindrome, otherwise No.','level','Yes',[['hello','No'],['a','Yes']]],
    ['Maximum in an array','Arrays','Easy','Read n, then n space-separated integers. Print the maximum value.','5\n2 8 3 9 1','9',[['3\n-5 -2 -8','-2'],['1\n7','7']]],
    ['Remove duplicates','Arrays','Medium','Read n followed by n integers. Print unique values in their original order, separated by spaces.','5\n1 2 2 3 1','1 2 3',[['3\n4 4 4','4'],['3\n1 2 3','1 2 3']]],
    ['Binary search','Searching','Medium','Read n, a sorted array of n integers, and a target. Print the first zero-based index of the target, or -1 if it is absent.','5\n1 3 5 7 9\n7','3',[['3\n1 2 3\n8','-1']]],
    ['Balanced brackets','Stacks','Hard','Read a string of parentheses. Print Yes if balanced, otherwise No.','(())','Yes',[['(()','No'],['()()','Yes']]],
    ['First non-repeating character','Strings','Hard','Read a lowercase word. Print the first character that occurs once, or -1 if none.','swiss','w',[['aabb','-1'],['abc','a']]],
   ];
const formats=[
 ['Two space-separated integers a and b.','Print a + b as one integer.','−1000000 ≤ a, b ≤ 1000000.'],
 ['One integer n.','Print exactly Even or Odd.','−1000000 ≤ n ≤ 1000000. Zero is even.'],
 ['Three space-separated integers a, b and c.','Print the largest value once, including when values tie.','Each value is within ±1000000.'],
 ['One positive integer n.','Print the sum 1 + 2 + … + n.','1 ≤ n ≤ 1000000. Use a 64-bit integer for the sum.'],
 ['One nonempty line of text; spaces are part of the text.','Print the reversed text, preserving every space.','1 ≤ text length ≤ 10000. Exclude the final input newline.'],
 ['One line of English letters and spaces.','Print the number of vowel occurrences.','0 ≤ text length ≤ 10000. Vowels are a, e, i, o, u in either case; y is not a vowel.'],
 ['One nonempty lowercase English word.','Print exactly Yes or No.','1 ≤ word length ≤ 10000.'],
 ['Line 1: a positive integer n. Line 2: exactly n integers.','Print the maximum array value.','1 ≤ n ≤ 10000; each value is within ±1000000.'],
 ['Line 1: a positive integer n. Line 2: exactly n integers.','Print each distinct value once in order of its first occurrence, separated by single spaces.','1 ≤ n ≤ 10000; each value is within ±1000000.'],
 ['Line 1: a positive integer n. Line 2: n integers in nondecreasing order. Line 3: the target integer.','Print the first matching zero-based index, or -1 if absent.','1 ≤ n ≤ 10000; values and target are within ±1000000. Duplicates are allowed. Use O(log n) search.'],
 ['One nonempty line containing only ( and ).','Print Yes if every opening parenthesis has a correctly ordered closing parenthesis, otherwise No.','1 ≤ length ≤ 10000.'],
 ['One nonempty lowercase English word.','Print the first character with total frequency one, or -1 if none exists.','1 ≤ length ≤ 10000.']
];
const secondExamples=[['-8 3','-5','Adding 3 to -8 gives -5.'],['13','Odd','13 has remainder 1 when divided by 2.'],['2 8 8','8','The largest value is 8; print it once even though it occurs twice.'],['4','10','1 + 2 + 3 + 4 = 10.'],['ab cd','dc ba','Reverse every character, including the middle space.'],['OpenAI','4','O, e, A and I are vowels.'],['abba','Yes','The reversed word is also abba.'],['4\n-9 -1 -7 -3','-1','Among these negative numbers, -1 is the largest.'],['6\n5 2 5 3 2 4','5 2 3 4','Keep the first 5, 2, 3 and 4; skip later copies.'],['6\n1 3 3 3 7 9\n3','1','The target occurs at indices 1, 2 and 3. Return the first index, 1.'],[')((','No','The first closing parenthesis has no preceding opening parenthesis.'],['aabcc','b','Only b occurs exactly once.']];
const explanations=['3 + 5 = 8.','8 is divisible by 2.','12 is greater than both 4 and 9.','1 + 2 + 3 + 4 + 5 = 15.','Reading hello from right to left gives olleh.','The vowels are e, o and o, for a total of 3.','level reads the same in both directions.','9 is the largest of the five array values.','Keep the first 1, 2 and 3 and skip later occurrences.','The target 7 is at zero-based index 3.','Both opening parentheses are closed in the correct order.','s occurs three times; w and i occur once. w appears first.'];
export function foundationQuestions(language:string){
 return questions.map(([title,topic,difficulty,prompt,input,output,hidden],i)=>({title,topic,difficulty,prompt,language,order:i+1,points:difficulty==='Hard'?100:difficulty==='Medium'?75:50,inputFormat:formats[i][0],outputFormat:formats[i][1],constraints:formats[i][2],samples:[{input,output,explanation:explanations[i]},{input:secondExamples[i][0],output:secondExamples[i][1],explanation:secondExamples[i][2]}],tests:hidden.map(([input,output])=>({input,output})),version:2}));
}
